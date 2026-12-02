import { WebhookSignatureValidator } from "mercadopago";
import { createHash } from "node:crypto";
import { mpConfig } from "../config/mercadopago.js";
import ApiError from "../utils/ApiError.js";
import { esOrdenPrueba } from "../integrations/mercadopago.js";
const rechazar = (req, motivo, mensaje = "Notificación no autenticada", status = 401) => {
  req.webhookMotivo = motivo;
  throw new ApiError(status, mensaje);
};
export function validarWebhook(req) {
  if (!mpConfig.habilitado)
    throw new ApiError(503, "Los pagos de prueba no están configurados");
  const id = req.query["data.id"],
    requestId = req.get("x-request-id"),
    signature = req.get("x-signature");
  if (
    typeof id !== "string" ||
    !esOrdenPrueba(id.toUpperCase()) ||
    !requestId ||
    !/^[-a-zA-Z0-9_]{1,120}$/.test(requestId)
  )
    rechazar(req, "IDENTIFICACION_INVALIDA");
  const parts = signature?.split(",").map((p) => p.trim()),
    ts = parts?.find((p) => p.startsWith("ts="))?.slice(3);
  if (
    parts?.length !== 2 ||
    !/^\d{10}(?:\d{3})?$/.test(ts ?? "") ||
    !parts.some((p) => /^v1=[a-f0-9]{64}$/.test(p))
  )
    rechazar(req, "FORMATO_FIRMA_INVALIDO");
  try {
    WebhookSignatureValidator.validate({
      xSignature: signature,
      xRequestId: requestId,
      // El manifiesto del proveedor usa el ID alfanumérico en minúsculas.
      // El SDK 3.6.2 verifica HMAC, pero no hace esta normalización.
      dataId: id.toLowerCase(),
      secret: mpConfig.webhookSecret,
    });
  } catch {
    rechazar(req, "HMAC_INVALIDO");
  }
  // El SDK verifica el HMAC. Se admite ts en segundos o milisegundos, como en la documentación.
  const ms = Number(ts) * (ts.length === 10 ? 1000 : 1);
  if (Math.abs(Date.now() - ms) > 300000)
    rechazar(req, "TIMESTAMP_FUERA_DE_VENTANA", "La notificación está fuera de la ventana de recepción");
  const recursoId = id.toUpperCase();
  if (req.body?.type !== "order" || typeof req.body?.data?.id !== "string" ||
      req.body.data.id.toUpperCase() !== recursoId || req.body?.live_mode !== false ||
      String(req.body?.user_id) !== mpConfig.collectorId)
    rechazar(req, "CUERPO_INCONSISTENTE", "La notificación no coincide con el recurso firmado", 400);
  return {
    recursoId,
    clave: createHash("sha256")
      .update(`${recursoId}:${requestId}:${ts}`)
      .digest("hex"),
  };
}
