import { storageDriver } from "../config/database.js";
import { obtenerPool } from "../config/pool.js";
import { transaccion } from "../database/transaccion.js";
import { crearStore, archivoPrivado, siguienteId } from "./json/store.js";
import ApiError from "../utils/ApiError.js";
const map = (r) =>
  r
    ? {
        id: Number(r.id),
        nombre: r.nombre,
        seleccion: r.seleccion,
        cotizacion: r.cotizacion,
        creadoEn: new Date(r.creado_en).toISOString(),
        actualizadoEn: new Date(r.actualizado_en).toISOString(),
      }
    : null;
let store;
const jsonStore = () =>
  (store ??= crearStore(archivoPrivado("configuraciones")));
export default {
  async listar(usuarioId) {
    if (storageDriver === "postgres")
      return (
        await obtenerPool().query(
          "SELECT * FROM configuraciones_guardadas WHERE usuario_id=$1 ORDER BY id DESC LIMIT 100",
          [usuarioId],
        )
      ).rows.map(map);
    return jsonStore()
      .leer()
      .filter((r) => r.usuarioId === usuarioId)
      .sort((a, b) => b.id - a.id)
      .map(({ usuarioId, ...r }) => r);
  },
  async obtener(usuarioId, id) {
    if (storageDriver === "postgres")
      return map(
        (
          await obtenerPool().query(
            "SELECT * FROM configuraciones_guardadas WHERE usuario_id=$1 AND id=$2",
            [usuarioId, id],
          )
        ).rows[0],
      );
    const r = jsonStore()
      .leer()
      .find((r) => r.usuarioId === usuarioId && r.id === id);
    if (!r) return null;
    const { usuarioId: _, ...data } = r;
    return data;
  },
  async guardar(usuarioId, id, datos) {
    if (storageDriver === "postgres")
      return transaccion(async (client) => {
        await client.query("SELECT id FROM usuarios WHERE id=$1 FOR UPDATE", [
          usuarioId,
        ]);
        if (
          !id &&
          (
            await client.query(
              "SELECT count(*)::int AS cantidad FROM configuraciones_guardadas WHERE usuario_id=$1",
              [usuarioId],
            )
          ).rows[0].cantidad >= 100
        )
          throw new ApiError(409, "Podés guardar hasta 100 configuraciones");
        const values = [
          usuarioId,
          datos.nombre,
          JSON.stringify(datos.seleccion),
          JSON.stringify(datos.cotizacion),
        ];
        const sql = id
          ? "UPDATE configuraciones_guardadas SET nombre=$2,seleccion=$3::jsonb,cotizacion=$4::jsonb,actualizado_en=clock_timestamp() WHERE usuario_id=$1 AND id=$5 RETURNING *"
          : "INSERT INTO configuraciones_guardadas(usuario_id,nombre,seleccion,cotizacion) VALUES($1,$2,$3::jsonb,$4::jsonb) RETURNING *";
        if (id) values.push(id);
        return map((await client.query(sql, values)).rows[0]);
      });
    const rows = jsonStore().leer();
    let row = id
      ? rows.find((r) => r.id === id && r.usuarioId === usuarioId)
      : null;
    if (id && !row) return null;
    if (!id) {
      if (rows.filter((r) => r.usuarioId === usuarioId).length >= 100)
        throw new ApiError(409, "Podés guardar hasta 100 configuraciones");
      row = {
        id: siguienteId(rows),
        usuarioId,
        creadoEn: new Date().toISOString(),
      };
      rows.push(row);
    }
    Object.assign(row, datos, { actualizadoEn: new Date().toISOString() });
    jsonStore().guardar(rows);
    const { usuarioId: _, ...data } = row;
    return data;
  },
  async eliminar(usuarioId, id) {
    if (storageDriver === "postgres")
      return Boolean(
        (
          await obtenerPool().query(
            "DELETE FROM configuraciones_guardadas WHERE usuario_id=$1 AND id=$2",
            [usuarioId, id],
          )
        ).rowCount,
      );
    const rows = jsonStore().leer(),
      filtered = rows.filter(
        (r) => !(r.id === id && r.usuarioId === usuarioId),
      );
    if (rows.length === filtered.length) return false;
    jsonStore().guardar(filtered);
    return true;
  },
};
