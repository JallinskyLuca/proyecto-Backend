import { createHash } from "node:crypto";
import { obtenerPool } from "../config/pool.js";
import { transaccion } from "../database/transaccion.js";
import { aCentavos, importe } from "../utils/importes.js";
import { revisionCarrito } from "../utils/revisionCarrito.js";
import { disponibleSql } from "./postgres/disponibilidadSql.js";
import ApiError from "../utils/ApiError.js";
import { mpConfig } from "../config/mercadopago.js";

const columnas = `p.id,p.total::text,p.creado_en,p.vence_en,p.actualizado_en,p.moneda,p.entorno,
 (SELECT json_build_object('estado',pa.estado,'verificado',pa.verificado,'observacion',pa.observacion,'consultadoEn',pa.consultado_en) FROM pagos pa WHERE pa.pedido_id=p.id ORDER BY pa.consultado_en DESC,pa.proveedor_id DESC LIMIT 1) AS pago,
 (SELECT ch.estado FROM checkouts ch WHERE ch.pedido_id=p.id) AS checkout_estado,
 CASE WHEN p.estado='pendiente' AND p.vence_en<=statement_timestamp() THEN 'vencido' ELSE p.estado END AS estado`;
const base = `SELECT ${columnas},COALESCE((SELECT json_agg(json_build_object('productoId',i.producto_id::float8,'sku',i.sku,'nombre',i.nombre,'cantidad',i.cantidad,'precioUnitario',i.precio_unitario::text,'subtotal',i.subtotal::text) ORDER BY i.producto_id) FROM pedido_items i WHERE i.pedido_id=p.id),'[]') AS items FROM pedidos p`;
const mapear = (r) => ({
  id: Number(r.id),
  estado: r.estado,
  entorno: r.entorno,
  moneda: r.moneda,
  total: r.total,
  items: r.items,
  creadoEn: r.creado_en.toISOString(),
  venceEn: r.vence_en.toISOString(),
  actualizadoEn: r.actualizado_en.toISOString(),
  pagoHabilitado: mpConfig.habilitado && r.estado === "pendiente" &&
    r.checkout_estado !== "bloqueado" &&
    !["rejected", "cancelled", "in_process", "authorized", "approved"].includes(r.pago?.estado),
  pago: r.pago ?? null,
  checkoutEstado: r.checkout_estado ?? null,
});
async function obtener(client, usuarioId, id) {
  const r = (
    await client.query(`${base} WHERE p.usuario_id=$1 AND p.id=$2`, [
      usuarioId,
      id,
    ])
  ).rows[0];
  return r ? mapear(r) : null;
}
export const obtenerPedido = (usuarioId, id) =>
  obtener(obtenerPool(), usuarioId, id);
export async function listarPedidos(usuarioId, f) {
  const { rows } = await obtenerPool().query(
    `WITH filtrados AS (${base} WHERE p.usuario_id=$1), pagina AS (SELECT * FROM filtrados ORDER BY id DESC LIMIT $2 OFFSET $3) SELECT (SELECT count(*)::integer FROM filtrados) AS total,COALESCE((SELECT json_agg(pagina ORDER BY id DESC) FROM pagina),'[]') AS data`,
    [usuarioId, f.limite, f.offset],
  );
  return {
    total: rows[0].total,
    data: rows[0].data.map((r) =>
      mapear({
        ...r,
        creado_en: new Date(r.creado_en),
        vence_en: new Date(r.vence_en),
        actualizado_en: new Date(r.actualizado_en),
      }),
    ),
  };
}
export async function crearPedido(usuarioId, entrada, minutos) {
  return transaccion(async (client) => {
    await client.query("SET LOCAL lock_timeout='5s'");
    await client.query("SET LOCAL statement_timeout='10s'");
    // Serializa reintentos de la misma confirmación antes de leer su resultado.
    await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", [
      `pedido:${usuarioId}:${entrada.claveIdempotencia}`,
    ]);
    const hash = createHash("sha256")
      .update(JSON.stringify([entrada.version, entrada.revision]))
      .digest("hex");
    const existing = (
      await client.query(
        "SELECT id,solicitud_hash FROM pedidos WHERE usuario_id=$1 AND clave_idempotencia=$2",
        [usuarioId, entrada.claveIdempotencia],
      )
    ).rows[0];
    if (existing) {
      if (existing.solicitud_hash !== hash)
        throw new ApiError(
          409,
          "Esta clave de confirmación ya se usó con otro contenido",
        );
      return {
        pedido: await obtener(client, usuarioId, existing.id),
        repetido: true,
      };
    }
    const cart = (
      await client.query(
        "SELECT id,version FROM carritos WHERE usuario_id=$1 FOR UPDATE",
        [usuarioId],
      )
    ).rows[0];
    if (!cart || Number(cart.version) !== entrada.version)
      throw new ApiError(
        409,
        "Tu carrito cambió. Revisalo antes de confirmar el pedido",
      );
    const items = (
      await client.query(
        "SELECT producto_id,cantidad FROM carrito_items WHERE carrito_id=$1 ORDER BY producto_id",
        [cart.id],
      )
    ).rows.map((r) => ({
      productoId: Number(r.producto_id),
      cantidad: r.cantidad,
    }));
    if (!items.length)
      throw new ApiError(400, "Agregá productos antes de confirmar un pedido");
    const pending = (
      await client.query(
        "SELECT count(*)::integer AS n FROM pedidos WHERE usuario_id=$1 AND estado='pendiente' AND vence_en>statement_timestamp()",
        [usuarioId],
      )
    ).rows[0].n;
    if (pending >= 3)
      throw new ApiError(
        409,
        "Ya tenés tres pedidos pendientes. Cancelá uno o esperá su vencimiento",
      );
    const ids = items.map((i) => i.productoId);
    // Primero bloquear; después consultar reservas en otra sentencia para ver commits que esperábamos.
    const locked = (
      await client.query(
        "SELECT id,nombre,sku,precio::text,activo FROM productos WHERE id=ANY($1::bigint[]) ORDER BY id FOR UPDATE",
        [ids],
      )
    ).rows.map((p) => ({ ...p, id: Number(p.id) }));
    if (locked.length !== items.length || locked.some((p) => !p.activo))
      throw new ApiError(
        409,
        "Hay productos no disponibles. Actualizá tu carrito",
      );
    if (revisionCarrito(items, locked) !== entrada.revision)
      throw new ApiError(
        409,
        "Los precios cambiaron. Actualizá y revisá el carrito antes de confirmar",
        [{ field: "revision", message: "Revisión de precios vencida" }],
      );
    const available = (
      await client.query(
        `SELECT p.id,${disponibleSql()} AS disponible FROM productos p WHERE p.id=ANY($1::bigint[])`,
        [ids],
      )
    ).rows;
    if (
      items.some(
        (i) =>
          Number(
            available.find((p) => Number(p.id) === i.productoId)?.disponible ??
              0,
          ) < i.cantidad,
      )
    )
      throw new ApiError(
        409,
        "No hay unidades disponibles para toda la selección. Actualizá el carrito",
      );
    let total = 0n;
    const lines = items.map((i) => {
      const p = locked.find((p) => p.id === i.productoId),
        cents = aCentavos(p.precio);
      if (cents < 1n) throw new ApiError(409, "Un precio necesita revisión");
      const subtotal = cents * BigInt(i.cantidad);
      total += subtotal;
      return {
        ...i,
        sku: p.sku,
        nombre: p.nombre,
        precio: importe(cents),
        subtotal: importe(subtotal),
      };
    });
    const order = (
      await client.query(
        "INSERT INTO pedidos(usuario_id,clave_idempotencia,solicitud_hash,total,vence_en) VALUES ($1,$2,$3,$4,clock_timestamp()+($5*interval '1 minute')) RETURNING id,vence_en",
        [usuarioId, entrada.claveIdempotencia, hash, importe(total), minutos],
      )
    ).rows[0];
    for (const line of lines) {
      await client.query(
        "INSERT INTO pedido_items(pedido_id,producto_id,sku,nombre,cantidad,precio_unitario,subtotal) VALUES ($1,$2,$3,$4,$5,$6,$7)",
        [
          order.id,
          line.productoId,
          line.sku,
          line.nombre,
          line.cantidad,
          line.precio,
          line.subtotal,
        ],
      );
      await client.query(
        "INSERT INTO reservas_stock(pedido_id,producto_id,cantidad,vence_en) VALUES ($1,$2,$3,$4)",
        [order.id, line.productoId, line.cantidad, order.vence_en],
      );
    }
    // El pedido es una copia; el carrito queda vacío en la misma transacción.
    await client.query("DELETE FROM carrito_items WHERE carrito_id=$1", [
      cart.id,
    ]);
    await client.query(
      "UPDATE carritos SET version=version+1,actualizado_en=clock_timestamp() WHERE id=$1",
      [cart.id],
    );
    return {
      pedido: await obtener(client, usuarioId, order.id),
      repetido: false,
    };
  });
}
export async function cancelarPedido(usuarioId, id) {
  return transaccion(async (client) => {
    const order = (
      await client.query(
        "SELECT id,estado FROM pedidos WHERE usuario_id=$1 AND id=$2 FOR UPDATE",
        [usuarioId, id],
      )
    ).rows[0];
    if (!order) return null;
    if (["confirmado", "en_revision"].includes(order.estado))
      throw new ApiError(
        409,
        "Este pedido requiere revisión de pago y no admite cancelar la reserva desde aquí",
      );
    if (order.estado === "pendiente") {
      const r = (
        await client.query(
          "UPDATE pedidos SET estado=CASE WHEN vence_en<=clock_timestamp() THEN 'vencido' ELSE 'cancelado' END,actualizado_en=clock_timestamp() WHERE id=$1 RETURNING estado",
          [id],
        )
      ).rows[0];
      await client.query(
        "UPDATE reservas_stock SET estado=$2 WHERE pedido_id=$1 AND estado='activa'",
        [id, r.estado === "vencido" ? "vencida" : "liberada"],
      );
    }
    return obtener(client, usuarioId, id);
  });
}
export async function vencerPedidos() {
  return transaccion(async (client) => {
    const { rows } = await client.query(
      "SELECT id FROM pedidos WHERE estado='pendiente' AND vence_en<=clock_timestamp() ORDER BY id FOR UPDATE SKIP LOCKED LIMIT 100",
    );
    if (!rows.length) return 0;
    const ids = rows.map((r) => r.id);
    await client.query(
      "UPDATE pedidos SET estado='vencido',actualizado_en=clock_timestamp() WHERE id=ANY($1::bigint[])",
      [ids],
    );
    await client.query(
      "UPDATE reservas_stock SET estado='vencida' WHERE pedido_id=ANY($1::bigint[]) AND estado='activa'",
      [ids],
    );
    return rows.length;
  });
}
