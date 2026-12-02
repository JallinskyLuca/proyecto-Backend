import * as service from "../services/pagosService.js";
export async function checkout(req, res) {
  res.json({
    status: "success",
    data: await service.checkout(req.usuario.id, req.params.id, req.body),
  });
}
export async function conciliar(req, res) {
  const data = await service.conciliar(req.usuario.id, req.params.id, req.body);
  res.locals.pedidoId = data.id;
  res.locals.pedidoEstado = data.estado;
  res.json({ status: "success", data });
}
export async function webhook(req, res) {
  res.locals.eventoId = await service.recibirWebhook(req);
  res.status(200).json({ status: "success", message: "Notificación recibida" });
}
