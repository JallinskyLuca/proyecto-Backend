import repository from "../repositories/armadosRepository.js";
import { validarConfiguracion } from "./configuracionesService.js";
import { validarId } from "../validators/validaciones.js";
import ApiError from "../utils/ApiError.js";
const existe = (r) => {
  if (!r) throw new ApiError(404, "Configuración no encontrada");
  return r;
};
export const listarArmados = (usuarioId) => repository.listar(usuarioId);
export async function obtenerArmado(usuarioId, id) {
  const r = existe(await repository.obtener(usuarioId, validarId(id)));
  try {
    const actual = await validarConfiguracion(r.seleccion);
    return { ...r, actual, cambioPrecio: actual.total !== r.cotizacion.total };
  } catch (error) {
    if (error instanceof ApiError && [404, 409].includes(error.statusCode))
      return { ...r, actual: null, aviso: error.message };
    throw error;
  }
}
export async function guardarArmado(usuarioId, id, body) {
  const numero = id === undefined ? undefined : validarId(id);
  if (numero) existe(await repository.obtener(usuarioId, numero));
  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body) ||
    Object.keys(body).some((k) => !["nombre", "seleccion"].includes(k)) ||
    typeof body.nombre !== "string" ||
    !body.nombre.trim() ||
    Array.from(body.nombre.trim()).length > 80
  )
    throw new ApiError(400, "Enviar nombre de hasta 80 caracteres y seleccion");
  const cotizacion = await validarConfiguracion(body.seleccion);
  return existe(
    await repository.guardar(usuarioId, numero, {
      nombre: body.nombre.trim(),
      seleccion: cotizacion.seleccion,
      cotizacion,
    }),
  );
}
export async function eliminarArmado(usuarioId, id) {
  existe(await repository.eliminar(usuarioId, validarId(id)));
}
