import { obtenerPool } from "../../config/pool.js";
import { fichaSql } from "./especificacionesSql.js";
import { normalizarSql } from "./catalogoSql.js";
import { disponibleSql } from "./disponibilidadSql.js";
const consulta = `SELECT p.id,p.nombre,p.sku,p.imagen,p.origen - 'caracteristicas' AS origen,p.stock,${disponibleSql()} AS stock_disponible,p.activo,p.precio::text AS precio,${fichaSql} AS especificaciones FROM productos p LEFT JOIN componentes_pc pc ON pc.producto_id=p.id`;
const mapear = (r) => ({
  id: Number(r.id),
  nombre: r.nombre,
  sku: r.sku,
  imagen: r.imagen,
  origen: r.origen ?? null,
  stock: Number(r.stock),
  stockDisponible: Number(r.stock_disponible),
  activo: r.activo,
  precio: r.precio,
  especificaciones: r.especificaciones,
});
export default {
  async obtenerSeleccion(ids, executor = obtenerPool()) {
    return (
      await executor.query(`${consulta} WHERE p.id=ANY($1::bigint[])`, [ids])
    ).rows.map(mapear);
  },
  async listarOpciones() {
    return (
      await obtenerPool().query(
        `${consulta} WHERE p.activo AND pc.producto_id IS NOT NULL ORDER BY ${normalizarSql("p.nombre")} COLLATE "C",p.id`,
      )
    ).rows.map(mapear);
  },
};
