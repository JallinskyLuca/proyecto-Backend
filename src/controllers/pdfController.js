import { cotizacionPdf, pedidoPdf } from "../services/pdfService.js";
import ApiError from "../utils/ApiError.js";
export function sinQueryPdf(req, res, next) {
  if (Object.keys(req.query).length) throw new ApiError(400, "La descarga de PDF no admite parámetros de consulta");
  next();
}
function enviar(res, result) {
  res.set({ "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${result.archivo}"`,
    "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
  res.send(result.buffer);
}
export async function cotizacion(req, res) { enviar(res, await cotizacionPdf(req.body)); }
export async function comprobante(req, res) { enviar(res, await pedidoPdf(req.usuario.id, req.params.id)); }
