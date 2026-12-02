import { randomUUID } from "node:crypto";
import { validarConfiguracion } from "./configuracionesService.js";
import { obtener as obtenerPedido } from "./pedidosService.js";
import { generarDocumento, fechaPdf } from "../pdf/documento.js";
import { aCentavos } from "../utils/importes.js";
import ApiError from "../utils/ApiError.js";

async function crear(model, archivo) {
  try { return { buffer: await generarDocumento(model), archivo }; }
  catch (error) {
    if (error.message === "PDF_LIMITE") throw new ApiError(413, "El documento supera el límite de generación de PDF");
    throw error;
  }
}
export async function cotizacionPdf(seleccion) {
  const q = await validarConfiguracion(seleccion);
  const ref = `COT-${randomUUID().slice(0, 8).toUpperCase()}`;
  return crear({
    referencia: ref, emitidoEn: q.consultadoEn, titulo: "Cotización de componentes",
    subtitulo: "Tu selección de hardware, calculada con los precios actuales del catálogo.",
    estado: { compatible: "Cumple las reglas verificadas", incompleta: "Configuración incompleta", incompatible: "Configuración con incompatibilidades" }[q.estado],
    contexto: `${q.seleccion.plataformaMemoria ?? "Plataforma sin definir"} | ${q.disponible ? "Stock disponible al cotizar" : "Hay faltantes de stock"}`,
    alerta: q.estado !== "compatible" || !q.disponible, tablaTitulo: "DETALLE DE TU SELECCIÓN",
    items: q.componentes.map((i) => ({ ...i, nota: i.incluido ? "Incluido con el procesador. Sin costo adicional." : `SKU: ${i.sku} | Disponibles al cotizar: ${i.stock}` })),
    total: q.total, presupuesto: q.presupuesto,
    secciones: [
      { titulo: "Revisión de compatibilidad", mensajes: [...q.errores, ...q.pendientes].map((m) => m.message) },
      { titulo: "Observaciones", mensajes: q.advertencias.map((m) => m.message) },
      { titulo: "Condiciones de la cotización", mensajes: ["Precios y disponibilidad consultados al emitir este documento. La cotización no reserva unidades ni confirma una compra."] },
    ],
    pie: "Cotización orientativa. No constituye factura ni reserva de stock.",
  }, `GEB-Cotizacion-${ref}.pdf`);
}
export async function pedidoPdf(usuarioId, id) {
  const p = await obtenerPedido(usuarioId, id);
  if (p.estado !== "confirmado" || p.pago?.estado !== "approved" || p.pago?.verificado !== true)
    throw new ApiError(409, "El comprobante está disponible cuando el pago de prueba queda confirmado");
  const suma = p.items.reduce((total, i) => {
    const line = aCentavos(i.precioUnitario) * BigInt(i.cantidad);
    if (line !== aCentavos(i.subtotal)) throw new ApiError(409, "Los importes del pedido necesitan revisión");
    return total + line;
  }, 0n);
  if (suma !== aCentavos(p.total)) throw new ApiError(409, "El total del pedido necesita revisión");
  const ref = `DEMO-${String(p.id).padStart(6, "0")}`;
  return crear({ referencia: ref, emitidoEn: new Date().toISOString(), titulo: "Comprobante de compra simulada",
    subtitulo: `Pedido #${p.id} | Creado el ${fechaPdf(p.creadoEn)}`,
    estado: "Pago de prueba confirmado", contexto: "Mercado Pago sandbox | Sin cobros ni envíos reales", alerta: false,
    tablaTitulo: "PRODUCTOS DEL PEDIDO", items: p.items.map((i) => ({ ...i, nota: `SKU: ${i.sku}` })), total: p.total,
    secciones: [{ titulo: "Información del comprobante", mensajes: [
      "Este documento corresponde a una compra educativa en el entorno de demostración. No constituye factura fiscal ni acredita una compra o un cobro real.",
      "Los productos y precios corresponden a la copia guardada al confirmar el pedido. Los cambios posteriores del catálogo no modifican estos importes.",
      "La descarga del comprobante no genera otro pago, reserva ni movimiento de inventario.",
    ] }], pie: "Compra simulada. No constituye factura fiscal. Sin cobro real.",
  }, `GEB-Comprobante-${ref}.pdf`);
}
