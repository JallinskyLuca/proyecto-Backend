import * as service from "../services/pedidosService.js";
import ApiError from "../utils/ApiError.js";
export async function crear(req, res) {
  const { pedido, repetido } = await service.crear(req.usuario.id, req.body);
  res.locals.pedidoId = pedido.id;
  res.locals.pedidoEstado = pedido.estado;
  res
    .status(repetido ? 200 : 201)
    .json({ status: "success", data: pedido, repetido });
}
export async function listar(req, res) {
  res.json({
    status: "success",
    ...(await service.listar(req.usuario.id, req.query)),
  });
}
export async function obtener(req, res) {
  res.json({
    status: "success",
    data: await service.obtener(req.usuario.id, req.params.id),
  });
}
export async function cancelar(req, res) {
  const data = await service.cancelar(req.usuario.id, req.params.id, req.body);
  res.locals.pedidoId = data.id;
  res.locals.pedidoEstado = data.estado;
  res.json({
    status: "success",
    data,
  });
}
export function sinQuery(req, res, next) {
  if (Object.keys(req.query).length)
    throw new ApiError(400, "Esta operación no admite parámetros de consulta");
  next();
}
