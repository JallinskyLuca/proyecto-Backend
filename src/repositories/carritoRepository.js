import { obtenerPool } from "../config/pool.js";
import { transaccion } from "../database/transaccion.js";
import ApiError from "../utils/ApiError.js";

export async function obtenerCarrito(usuarioId) {
  // Un único snapshot obtiene versión e ítems sin mezclar dos modificaciones.
  const { rows } = await obtenerPool().query(
    `SELECT c.version, c.actualizado_en, COALESCE(json_agg(json_build_object('productoId', i.producto_id::float8, 'cantidad', i.cantidad) ORDER BY i.producto_id) FILTER (WHERE i.producto_id IS NOT NULL), '[]') AS items
     FROM carritos c LEFT JOIN carrito_items i ON i.carrito_id=c.id WHERE c.usuario_id=$1 GROUP BY c.id`,
    [usuarioId],
  );
  return rows[0]
    ? {
        version: Number(rows[0].version),
        items: rows[0].items,
        actualizadoEn: rows[0].actualizado_en.toISOString(),
      }
    : { version: 0, items: [], actualizadoEn: null };
}
export async function modificarCarrito(usuarioId, expectedVersion, change) {
  return transaccion(async (client) => {
    await client.query(
      "INSERT INTO carritos(usuario_id) VALUES ($1) ON CONFLICT (usuario_id) DO NOTHING",
      [usuarioId],
    );
    const {
      rows: [cart],
    } = await client.query(
      "SELECT id, version FROM carritos WHERE usuario_id=$1 FOR UPDATE",
      [usuarioId],
    );
    if (Number(cart.version) !== expectedVersion)
      throw new ApiError(
        409,
        "Tu carrito cambió en otra pestaña. Actualizalo antes de continuar.",
        [{ field: "version", message: "Volvé a consultar tu carrito" }],
      );
    const { rows } = await client.query(
      "SELECT producto_id, cantidad FROM carrito_items WHERE carrito_id=$1 ORDER BY producto_id",
      [cart.id],
    );
    const items = await change(
      rows.map((r) => ({
        productoId: Number(r.producto_id),
        cantidad: r.cantidad,
      })),
      client,
    );
    await client.query("DELETE FROM carrito_items WHERE carrito_id=$1", [
      cart.id,
    ]);
    if (items.length)
      await client.query(
        "INSERT INTO carrito_items(carrito_id, producto_id, cantidad) SELECT $1, p, q FROM unnest($2::bigint[], $3::integer[]) AS t(p,q)",
        [cart.id, items.map((i) => i.productoId), items.map((i) => i.cantidad)],
      );
    const {
      rows: [updated],
    } = await client.query(
      "UPDATE carritos SET version=version+1, actualizado_en=clock_timestamp() WHERE id=$1 RETURNING version, actualizado_en",
      [cart.id],
    );
    return {
      items,
      version: Number(updated.version),
      actualizadoEn: updated.actualizado_en.toISOString(),
    };
  });
}
