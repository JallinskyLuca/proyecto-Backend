import { obtenerPool } from "../../config/pool.js";
import { transaccion } from "../../database/transaccion.js";
import { guardarFicha } from "./especificacionesSql.js";
import { errorDatos } from "../../utils/errorDatos.js";
import { reservadoSql } from "./disponibilidadSql.js";
import {
    normalizarSql,
    resolverCategoria,
    columnasProducto,
    mapearProducto,
    mapearMovimiento,
} from "./catalogoSql.js";
const consulta = `SELECT ${columnasProducto} FROM productos p JOIN categorias c ON c.id=p.categoria_id LEFT JOIN componentes_pc pc ON pc.producto_id=p.id`;
const obtener = async (client, id) =>
    mapearProducto(
        (await client.query(`${consulta} WHERE p.id=$1`, [id])).rows[0],
    );
const ORDENES_SQL = {
    id_asc: "id ASC",
    id_desc: "id DESC",
    precio_asc: "precio ASC, id ASC",
    precio_desc: "precio DESC, id ASC",
    nombre_asc: `${normalizarSql("nombre")} COLLATE "C" ASC, id ASC`,
};
async function actualizar(id, datos) {
    return transaccion(async (client) => {
        if (
            !(
                await client.query(
                    "SELECT id FROM productos WHERE id=$1 FOR UPDATE",
                    [id],
                )
            ).rowCount
        )
            return null;
        const categoriaId = await resolverCategoria(client, datos);
        const cambios = {
            ...datos,
            ...(categoriaId === undefined ? {} : { categoria_id: categoriaId }),
        };
        const fields = [
            "nombre",
            "precio",
            "categoria_id",
            "descripcion",
            "marca",
            "sku",
            "imagen",
            "activo",
        ].filter((field) => Object.hasOwn(cambios, field));
        const assignments = fields.map((field, i) => `${field}=$${i + 2}`);
        await client.query(
            `UPDATE productos SET ${[...assignments, "actualizado_en=clock_timestamp()"].join(", ")} WHERE id=$1`,
            [id, ...fields.map((field) => cambios[field])],
        );
        await guardarFicha(client, id, datos.especificaciones);
        return obtener(client, id);
    });
}
export default {
    async listar(f) {
        const conditions = f.incluirInactivos ? [] : ["p.activo"];
        const values = [];
        const parametro = (value) => {
            values.push(value);
            return `$${values.length}`;
        };
        for (const palabra of f.buscar.split(/\s+/).filter(Boolean)) {
            const literal = palabra.replace(
                /[\\%_]/g,
                (character) => `\\${character}`,
            );
            conditions.push(
                `${normalizarSql("p.nombre || ' ' || c.nombre || ' ' || p.marca || ' ' || p.sku")} LIKE ${parametro(`%${literal}%`)}`,
            );
        }
        if (f.categoria) conditions.push(`c.clave=${parametro(f.categoria)}`);
        if (f.precioMin !== null)
            conditions.push(`p.precio>=${parametro(f.precioMin)}`);
        if (f.precioMax !== null)
            conditions.push(`p.precio<=${parametro(f.precioMax)}`);
        const where = conditions.length
            ? ` WHERE ${conditions.join(" AND ")}`
            : "";
        const order = ORDENES_SQL[f.orden];
        if (!order) throw new Error("Orden de catálogo inválido");
        const limit = parametro(f.limite),
            offset = parametro(f.offset);
        const { rows } = await obtenerPool().query(
            `WITH filtrados AS (${consulta}${where}), pagina AS (SELECT * FROM filtrados ORDER BY ${order} LIMIT ${limit} OFFSET ${offset}) SELECT (SELECT count(*) FROM filtrados) AS total, COALESCE((SELECT json_agg(pagina ORDER BY ${order}) FROM pagina), '[]'::json) AS data`,
            values,
        );
        return {
            data: rows[0].data.map(mapearProducto),
            total: Number(rows[0].total),
        };
    },
    obtenerPorId: (id) => obtener(obtenerPool(), id),
    crear: (datos) =>
        transaccion(async (client) => {
            const categoriaId = await resolverCategoria(client, datos);
            const { rows } = await client.query(
                "INSERT INTO productos(nombre, categoria_id, precio, descripcion, marca, sku, imagen, activo) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id",
                [
                    datos.nombre,
                    categoriaId,
                    datos.precio,
                    datos.descripcion ?? "",
                    datos.marca ?? "Sin especificar",
                    datos.sku,
                    datos.imagen ?? "hero",
                    datos.activo ?? true,
                ],
            );
            await guardarFicha(client, rows[0].id, datos.especificaciones);
            return obtener(client, rows[0].id);
        }),
    reemplazar: actualizar,
    actualizar,
    eliminar: (id) =>
        transaccion(async (client) => {
            if (
                !(
                    await client.query(
                        "UPDATE productos SET activo=false, actualizado_en=clock_timestamp() WHERE id=$1 AND activo RETURNING id",
                        [id],
                    )
                ).rowCount
            )
                return null;
            return obtener(client, id);
        }),
    moverStock: (id, m, usuarioId) =>
        transaccion(async (client) => {
            const row = (
                await client.query(
                    "SELECT stock, activo FROM productos WHERE id=$1 FOR UPDATE",
                    [id],
                )
            ).rows[0];
            if (!row) return null;
            if (!row.activo) throw errorDatos("PRODUCTO_INACTIVO");
            const stock =
                row.stock + (m.tipo === "entrada" ? m.cantidad : -m.cantidad);
            if (stock < 0) throw errorDatos("STOCK_INSUFICIENTE");
            if (m.tipo === "salida") {
                const reservado = Number((await client.query(`SELECT ${reservadoSql()} AS reservado FROM productos p WHERE p.id=$1`,[id])).rows[0].reservado);
                if (stock < reservado) throw errorDatos("STOCK_RESERVADO");
            }
            if (stock > 2147483647) throw errorDatos("STOCK_EXCESIVO");
            const result = await client.query(
                "INSERT INTO movimientos_stock(producto_id,usuario_id,tipo,cantidad,motivo,stock_anterior,stock_resultante) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *",
                [id, usuarioId, m.tipo, m.cantidad, m.motivo, row.stock, stock],
            );
            await client.query(
                "UPDATE productos SET stock=$2, actualizado_en=clock_timestamp() WHERE id=$1",
                [id, stock],
            );
            return {
                producto: await obtener(client, id),
                movimiento: mapearMovimiento(result.rows[0]),
            };
        }),
    async listarMovimientos(id, f) {
        const { rows } = await obtenerPool().query(
            `WITH filtrados AS (SELECT * FROM movimientos_stock WHERE producto_id=$1), pagina AS (SELECT * FROM filtrados ORDER BY id DESC LIMIT $2 OFFSET $3) SELECT (SELECT count(*) FROM filtrados) AS total, COALESCE((SELECT json_agg(pagina ORDER BY id DESC) FROM pagina),'[]'::json) AS data`,
            [id, f.limite, f.offset],
        );
        return {
            total: Number(rows[0].total),
            data: rows[0].data.map(mapearMovimiento),
        };
    },
};
