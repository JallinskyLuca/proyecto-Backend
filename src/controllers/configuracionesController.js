import * as service from "../services/configuracionesService.js";
import ApiError from "../utils/ApiError.js";
import * as armados from "../services/armadosService.js";
export async function mias(req, res) {
  res.json({
    status: "success",
    data: await armados.listarArmados(req.usuario.id),
  });
}
export async function guardar(req, res) {
  res
    .status(req.params.id ? 200 : 201)
    .json({
      status: "success",
      data: await armados.guardarArmado(
        req.usuario.id,
        req.params.id,
        req.body,
      ),
    });
}
export async function obtener(req, res) {
  res.json({
    status: "success",
    data: await armados.obtenerArmado(req.usuario.id, req.params.id),
  });
}
export async function eliminar(req, res) {
  await armados.eliminarArmado(req.usuario.id, req.params.id);
  res.json({ status: "success", message: "Configuración eliminada" });
}
export async function opciones(req, res) {
  if (Object.keys(req.query).length)
    throw new ApiError(400, "Este listado no admite parámetros de consulta");
  res.json({ status: "success", data: await service.listarOpciones() });
}
export async function validar(req, res) {
  res.json({
    status: "success",
    data: await service.validarConfiguracion(req.body),
  });
}
