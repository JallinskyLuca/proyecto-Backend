import { randomUUID } from "node:crypto";
import { obtenerPool } from "../config/pool.js";
import { transaccion } from "../database/transaccion.js";
import { obtenerPedido } from "./pedidosRepository.js";
import ApiError from "../utils/ApiError.js";

export async function contextoPedido(usuarioId, id) {
  const pedido = await obtenerPedido(usuarioId, id);
  if (!pedido) throw new ApiError(404, "Pedido no encontrado");
  const r = (
    await obtenerPool().query(
      "SELECT referencia_pago FROM pedidos WHERE usuario_id=$1 AND id=$2",
      [usuarioId, id],
    )
  ).rows[0];
  return { ...pedido, referencia_pago: r.referencia_pago };
}
export async function prepararCheckout(usuarioId, id) {
  return transaccion(async (client) => {
    const p = (
      await client.query(
        "SELECT id FROM pedidos WHERE usuario_id=$1 AND id=$2 AND estado='pendiente' AND vence_en>clock_timestamp() FOR UPDATE",
        [usuarioId, id],
      )
    ).rows[0];
    if (!p)
      throw new ApiError(
        409,
        "El pedido ya no admite un pago. Actualizá Mis pedidos",
      );
    const r = await client.query(
      "INSERT INTO checkouts(pedido_id,estado) VALUES ($1,'creando') ON CONFLICT DO NOTHING RETURNING pedido_id",
      [id],
    );
    const c = (
      await client.query("SELECT * FROM checkouts WHERE pedido_id=$1", [id])
    ).rows[0];
    return { ...c, crear: r.rowCount === 1 };
  });
}
export async function guardarCheckout(id, data) {
  await obtenerPool().query(
    "UPDATE checkouts SET estado='listo',orden_id=$2,url=$3,actualizado_en=clock_timestamp() WHERE pedido_id=$1 AND estado IN ('creando','desconocido')",
    [id, data.ordenId, data.url],
  );
}
export const checkoutDesconocido = (id) =>
  obtenerPool().query(
    "UPDATE checkouts SET estado='desconocido',actualizado_en=clock_timestamp() WHERE pedido_id=$1 AND estado='creando'",
    [id],
  );
export const obtenerCheckout = (id) =>
  obtenerPool()
    .query("SELECT * FROM checkouts WHERE pedido_id=$1", [id])
    .then((r) => r.rows[0]);
export async function marcarRevision(client, id) {
  await client.query(
    "UPDATE pedidos SET estado='en_revision',actualizado_en=clock_timestamp() WHERE id=$1",
    [id],
  );
  await client.query(
    "UPDATE reservas_stock SET estado='liberada' WHERE pedido_id=$1 AND estado='activa'",
    [id],
  );
}
export async function guardarPago(resource) {
  return transaccion(async (client) => {
    await client.query("SET LOCAL lock_timeout='5s'");
    const p = (
      await client.query(
        "SELECT * FROM pedidos WHERE referencia_pago=$1 FOR UPDATE",
        [resource.referencia],
      )
    ).rows[0];
    if (!p) return null;
    const previous = (
      await client.query("SELECT * FROM pagos WHERE proveedor_id=$1", [
        resource.id,
      ])
    ).rows[0];
    if (previous && Number(previous.pedido_id) !== Number(p.id)) return null;
    if (
      previous &&
      previous.actualizado_proveedor.getTime() >=
        new Date(resource.actualizado).getTime()
    )
      return Number(p.id);
    await client.query(
      `INSERT INTO pagos(proveedor_id,pedido_id,estado,verificado,observacion,actualizado_proveedor) VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT(proveedor_id) DO UPDATE SET estado=excluded.estado,verificado=excluded.verificado,observacion=excluded.observacion,actualizado_proveedor=excluded.actualizado_proveedor,consultado_en=clock_timestamp()`,
      [
        resource.id,
        p.id,
        resource.estado,
        resource.valido,
        resource.motivo,
        resource.actualizado,
      ],
    );
    if (
      !resource.valido ||
      ["refunded", "charged_back", "in_mediation"].includes(resource.estado) ||
      (previous?.estado === "approved" && resource.estado !== "approved")
    ) {
      await marcarRevision(client, p.id);
      return Number(p.id);
    }
    if (resource.estado !== "approved") return Number(p.id);
    const others = (
      await client.query(
        "SELECT 1 FROM pagos WHERE pedido_id=$1 AND estado='approved' AND proveedor_id<>$2 LIMIT 1",
        [p.id, resource.id],
      )
    ).rowCount;
    if (others) {
      await marcarRevision(client, p.id);
      return Number(p.id);
    }
    if (p.estado === "confirmado") return Number(p.id);
    const valid = (
      await client.query(
        "SELECT 1 FROM pedidos WHERE id=$1 AND estado='pendiente' AND vence_en>clock_timestamp()",
        [p.id],
      )
    ).rowCount;
    if (!valid) {
      await marcarRevision(client, p.id);
      return Number(p.id);
    }
    const { rows: items } = await client.query(
      "SELECT producto_id,cantidad FROM pedido_items WHERE pedido_id=$1 ORDER BY producto_id",
      [p.id],
    );
    const { rows: products } = await client.query(
      "SELECT id,stock FROM productos WHERE id=ANY($1::bigint[]) ORDER BY id FOR UPDATE",
      [items.map((i) => i.producto_id)],
    );
    const { rows: reserves } = await client.query(
      "SELECT producto_id,cantidad FROM reservas_stock WHERE pedido_id=$1 AND estado='activa' AND vence_en>clock_timestamp()",
      [p.id],
    );
    if (
      items.some(
        (i) =>
          !reserves.some(
            (r) => r.producto_id === i.producto_id && r.cantidad === i.cantidad,
          ) ||
          Number(products.find((x) => x.id === i.producto_id)?.stock ?? 0) <
            i.cantidad,
      )
    ) {
      await marcarRevision(client, p.id);
      return Number(p.id);
    }
    for (const item of items) {
      const stock = Number(
        products.find((x) => x.id === item.producto_id).stock,
      );
      await client.query(
        "INSERT INTO movimientos_stock(producto_id,usuario_id,tipo,cantidad,motivo,stock_anterior,stock_resultante,pedido_id) VALUES ($1,$2,'salida',$3,$4,$5,$6,$7)",
        [
          item.producto_id,
          p.usuario_id,
          item.cantidad,
          `Compra simulada GEB · pedido #${p.id}`,
          stock,
          stock - item.cantidad,
          p.id,
        ],
      );
      await client.query(
        "UPDATE productos SET stock=stock-$2,actualizado_en=clock_timestamp() WHERE id=$1",
        [item.producto_id, item.cantidad],
      );
    }
    await client.query(
      "UPDATE reservas_stock SET estado='consumida' WHERE pedido_id=$1 AND estado='activa'",
      [p.id],
    );
    await client.query(
      "UPDATE pedidos SET estado='confirmado',actualizado_en=clock_timestamp() WHERE id=$1",
      [p.id],
    );
    return Number(p.id);
  });
}
export async function pedidoPorReferencia(ref) {
  return (
    await obtenerPool().query(
      "SELECT id,usuario_id,total::text,referencia_pago FROM pedidos WHERE referencia_pago=$1",
      [ref],
    )
  ).rows[0];
}
export async function registrarEvento(e) {
  const r = await obtenerPool().query(
    "INSERT INTO webhook_eventos(clave,recurso_id) VALUES ($1,$2) ON CONFLICT(clave) DO NOTHING RETURNING id",
    [e.clave, e.recursoId],
  );
  return Number(
    r.rows[0]?.id ??
      (
        await obtenerPool().query(
          "SELECT id FROM webhook_eventos WHERE clave=$1",
          [e.clave],
        )
      ).rows[0].id,
  );
}
export async function tomarEvento() {
  return transaccion(async (client) => {
    const r = (
      await client.query(
        "SELECT id,recurso_id,intentos FROM webhook_eventos WHERE intentos<8 AND ((estado='pendiente' AND proximo_intento<=clock_timestamp()) OR (estado='procesando' AND tomado_en<clock_timestamp()-interval '45 seconds')) ORDER BY id FOR UPDATE SKIP LOCKED LIMIT 1",
      )
    ).rows[0];
    if (!r) return null;
    const lease = randomUUID();
    await client.query(
      "UPDATE webhook_eventos SET estado='procesando',intentos=intentos+1,lease=$2,tomado_en=clock_timestamp() WHERE id=$1",
      [r.id, lease],
    );
    return { ...r, intentos: r.intentos + 1, lease };
  });
}
export const completarEvento = (e) =>
  obtenerPool().query(
    "UPDATE webhook_eventos SET estado='procesado',ultimo_error=NULL WHERE id=$1 AND lease=$2",
    [e.id, e.lease],
  );
export const reintentarEvento = (e) =>
  obtenerPool().query(
    "UPDATE webhook_eventos SET estado=CASE WHEN intentos>=8 THEN 'agotado' ELSE 'pendiente' END,ultimo_error='PROVEEDOR_NO_DISPONIBLE',proximo_intento=clock_timestamp()+($3*interval '1 second') WHERE id=$1 AND lease=$2",
    [e.id, e.lease, Math.min(600, 5 * 2 ** e.intentos)],
  );
export async function recuperarTrabajos() {
  await obtenerPool().query(
    "UPDATE checkouts SET estado='desconocido' WHERE estado='creando' AND actualizado_en<clock_timestamp()-interval '30 seconds'",
  );
  await obtenerPool().query(
    "UPDATE webhook_eventos SET estado='agotado',ultimo_error='PROCESAMIENTO_INTERRUMPIDO' WHERE estado='procesando' AND intentos>=8 AND tomado_en<clock_timestamp()-interval '45 seconds'",
  );
}
