import { normalizarTexto } from "../../validators/consultaCatalogo.js";
import { errorDatos } from "../../utils/errorDatos.js";
import { fichaSql } from "./especificacionesSql.js";
import { disponibleSql } from "./disponibilidadSql.js";
export const normalizarSql = (expression) =>
    `lower(translate(normalize(btrim(${expression}), NFC), 'ÁÉÍÓÚÜÑáéíóúüñ', 'AEIOUUNaeiouun'))`;
export async function resolverCategoria(client, datos) {
    if (datos.categoriaId !== undefined) {
        const c = (
            await client.query(
                "SELECT id, nombre, clave FROM categorias WHERE id=$1",
                [datos.categoriaId],
            )
        ).rows[0];
        if (!c) throw errorDatos("CATEGORIA_INEXISTENTE");
        if (datos.categoria && normalizarTexto(datos.categoria) !== c.clave)
            throw errorDatos("CATEGORIA_NO_COINCIDE");
        return Number(c.id);
    }
    if (!datos.categoria) return undefined;
    const { rows } = await client.query(
        "INSERT INTO categorias(nombre) VALUES ($1) ON CONFLICT (clave) DO UPDATE SET nombre=categorias.nombre RETURNING id",
        [datos.categoria],
    );
    return Number(rows[0].id);
}
export const columnasProducto = `p.id, p.nombre, p.precio, p.categoria_id, c.nombre AS categoria, p.descripcion, p.marca, p.sku, p.imagen, p.activo, p.stock, ${disponibleSql()} AS stock_disponible, p.creado_en, p.actualizado_en, p.origen - 'caracteristicas' AS origen, ${fichaSql} AS especificaciones`;
export const mapearProducto = (row) =>
    row
        ? {
              id: Number(row.id),
              nombre: row.nombre,
              categoria: row.categoria,
              categoriaId: Number(row.categoria_id),
              precio: Number(row.precio),
              descripcion: row.descripcion,
              marca: row.marca,
              sku: row.sku,
              imagen: row.imagen,
              origen: row.origen ?? null,
              activo: row.activo,
              stock: Number(row.stock),
              stockDisponible: Number(row.stock_disponible ?? row.stock),
              stockReservado: Number(row.stock)-Number(row.stock_disponible ?? row.stock),
              creadoEn: new Date(row.creado_en).toISOString(),
              actualizadoEn: new Date(row.actualizado_en).toISOString(),
              especificaciones: row.especificaciones ?? null,
          }
        : null;
export const mapearMovimiento = (r) => ({
    id: Number(r.id),
    productoId: Number(r.producto_id),
    usuarioId: r.usuario_id === null ? null : Number(r.usuario_id),
    tipo: r.tipo,
    cantidad: Number(r.cantidad),
    motivo: r.motivo,
    stockAnterior: Number(r.stock_anterior),
    stockResultante: Number(r.stock_resultante),
    creadoEn: new Date(r.creado_en).toISOString(),
});
