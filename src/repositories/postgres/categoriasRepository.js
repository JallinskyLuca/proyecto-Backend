import { obtenerPool } from "../../config/pool.js";
const mapear = (r) => ({
    id: Number(r.id),
    valor: r.clave,
    nombre: r.nombre,
    cantidad: Number(r.cantidad ?? 0),
});
export default {
    async listar(incluirInactivos = false) {
        const { rows } = await obtenerPool().query(
            'SELECT c.id, c.nombre, c.clave, count(p.id) AS cantidad FROM categorias c LEFT JOIN productos p ON p.categoria_id=c.id AND ($1 OR p.activo) GROUP BY c.id ORDER BY c.clave COLLATE "C"',
            [incluirInactivos],
        );
        return rows.map(mapear);
    },
    async crear(datos) {
        return mapear(
            (
                await obtenerPool().query(
                    "INSERT INTO categorias(nombre) VALUES ($1) RETURNING *",
                    [datos.nombre],
                )
            ).rows[0],
        );
    },
    async actualizar(id, datos) {
        const r = (
            await obtenerPool().query(
                "UPDATE categorias SET nombre=$2 WHERE id=$1 RETURNING *",
                [id, datos.nombre],
            )
        ).rows[0];
        return r ? mapear(r) : null;
    },
};
