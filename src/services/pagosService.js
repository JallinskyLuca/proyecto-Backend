import { mpConfig, checkoutUrl } from "../config/mercadopago.js";
import { exigirDemo } from "./pedidosService.js";
import { validarId } from "../validators/validaciones.js";
import { cancelarPedidoEntrada } from "../validators/pedidos.js";
import * as provider from "../integrations/mercadopago.js";
import * as repo from "../repositories/pagosRepository.js";
import { obtenerPedido } from "../repositories/pedidosRepository.js";
import { aCentavos } from "../utils/importes.js";
import { validarWebhook } from "../validators/webhook.js";
import { extraerReferenciaPago } from "../utils/referenciaPago.js";
import ApiError from "../utils/ApiError.js";

function exigirPagos() {
  exigirDemo();
  if (!mpConfig.habilitado)
    throw new ApiError(
      503,
      "Mercado Pago de prueba todavía no está configurado. Podés seguir usando las reservas demo.",
    );
}
export async function checkout(usuarioId, id, body) {
  exigirPagos();
  cancelarPedidoEntrada(body);
  id = validarId(id);
  const order = await repo.contextoPedido(usuarioId, id);
  if (order.estado !== "pendiente")
    throw new ApiError(409, "El pedido ya no admite un pago");
  if (!order.pagoHabilitado)
    throw new ApiError(409, "Este checkout ya no admite un intento. Consultá el pago o cancelá la reserva para crear otro pedido.");
  if (new Date(order.venceEn).getTime() - Date.now() < 60000)
    throw new ApiError(409, "La reserva está por vencer. Creá un pedido nuevo para pagar.");
  try {
    await provider.verificarVendedor();
  } catch {
    throw new ApiError(
      503,
      "No pudimos validar el vendedor de prueba. Revisá la configuración privada.",
    );
  }
  const c = await repo.prepararCheckout(usuarioId, id);
  if (c.estado === "listo") return { url: checkoutUrl(c.url), entorno: "demo" };
  if (c.estado === "bloqueado")
    throw new ApiError(409, "Este intento pertenece al flujo anterior. Cancelá la reserva y creá un pedido nuevo.");
  if (!c.crear)
    throw new ApiError(
      409,
      "Ya hay un intento de checkout. Usá Consultar pago para recuperar su estado.",
    );
  try {
    const result = await provider.crearOrden(order);
    await repo.guardarCheckout(id, result);
    if ((await obtenerPedido(usuarioId, id))?.estado !== "pendiente")
      throw new ApiError(
        409,
        "La reserva venció durante la creación del checkout. Revisá Mis pedidos.",
      );
    return { url: result.url, entorno: "demo" };
  } catch (error) {
    if (error instanceof ApiError) throw error;
    await repo.checkoutDesconocido(id);
    throw new ApiError(
      503,
      "No pudimos confirmar la creación del checkout. Usá Consultar pago antes de volver a intentarlo.",
    );
  }
}
// Estados del proveedor normalizados para mantener el contrato local de Mis pedidos.
function estadoLocal(p) {
  return ({ created: "pending", processing: "in_process", action_required: "authorized",
    failed: "rejected", canceled: "cancelled", refunded: "refunded" })[p.status] ??
    (p.status === "processed" && p.status_detail === "accredited" ? "approved" : "desconocido");
}
function validarAcreditacion(p, total) {
  const payments = p.transactions?.payments;
  if (!Array.isArray(payments) || payments.length !== 1) throw Error("PAGO_MULTIPLE_O_AUSENTE");
  const pay = payments[0];
  if (!/^PAY[A-Z0-9]{20,40}$/.test(pay.id ?? "") || pay.status !== "processed" || pay.status_detail !== "accredited")
    throw Error("ACREDITACION_INCOMPLETA");
  if (!["credit_card", "debit_card"].includes(pay.payment_method?.type) || pay.payment_method.installments !== 1)
    throw Error("MEDIO_NO_ADMITIDO");
  if (provider.importeProveedor(pay.amount) !== total || provider.importeProveedor(pay.paid_amount) !== total ||
      provider.importeProveedor(p.total_paid_amount) !== total)
    throw Error("IMPORTE_ACREDITADO_INVALIDO");
  if ((p.transactions.refunds?.length ?? 0) || (p.transactions.chargebacks?.length ?? 0) ||
      provider.importeProveedor(pay.refunded_amount ?? "0.00") !== 0n)
    throw Error("DEVOLUCION_O_CONTRACARGO");
}
export async function procesarOrden(id, recepcion = null) {
  await provider.verificarVendedor();
  const p = await provider.obtenerOrden(id);
  if (p.id !== id) throw Error("RECURSO_INCORRECTO");
  const referencia = extraerReferenciaPago(p.external_reference);
  if (!referencia) return null;
  const row = await repo.pedidoPorReferencia(referencia);
  if (!row) return null;
  const c = await repo.obtenerCheckout(row.id);
  if (!c || c.estado === "bloqueado") return null;
  const pedido = await repo.contextoPedido(row.usuario_id, row.id);
  let motivo = null, result;
  try { result = provider.validarOrden(p, pedido); }
  catch { motivo = "DATOS_ORDEN_INVALIDOS"; }
  // Otra aprobación para la referencia pasa a revisión, nunca genera otra salida.
  if (!motivo && c.estado !== "listo") await repo.guardarCheckout(row.id, result);
  const estado = estadoLocal(p);
  if (estado === "desconocido") motivo ??= "ESTADO_NO_ADMITIDO";
  if (p.status_detail === "partially_refunded" || (p.transactions?.refunds?.length ?? 0) ||
      (p.transactions?.chargebacks?.length ?? 0)) motivo ??= "DEVOLUCION_O_CONTRACARGO";
  if (!motivo && estado === "approved") {
    try { validarAcreditacion(p, aCentavos(pedido.total)); }
    catch { motivo = "ACREDITACION_INVALIDA"; }
  }
  const date = new Date(p.last_updated_date);
  if (!Number.isFinite(date.getTime()) || date.getTime() > Date.now() + 300000)
    throw Error("FECHA_PROVEEDOR_INVALIDA");
  const saved = await repo.guardarPago({ id, referencia, estado,
    actualizado: date.toISOString(), valido: !motivo, motivo });
  if (saved) console.info(JSON.stringify({ evento: "orden_consultada", recepcion,
    pedido: saved, orden: id, estadoProveedor: p.status, verificado: !motivo }));
  return saved;
}
export async function conciliar(usuarioId, id, body) {
  exigirPagos();
  cancelarPedidoEntrada(body);
  id = validarId(id);
  const pedido = await repo.contextoPedido(usuarioId, id);
  try {
    await provider.verificarVendedor();
    const c = await repo.obtenerCheckout(id);
    if (!c || c.estado === "bloqueado") return obtenerPedido(usuarioId, id);
    // GET directo si se conoce el ID; búsqueda solo si se perdió la respuesta de creación.
    const ids = c.estado === "listo" ? [c.orden_id] : await provider.buscarOrdenes(pedido);
    for (const orderId of ids) await procesarOrden(orderId);
    return obtenerPedido(usuarioId, id);
  } catch {
    throw new ApiError(503, "No pudimos consultar Mercado Pago. Tu pedido se conserva; volvé a consultar más tarde.");
  }
}
export async function recibirWebhook(req) {
  const event = validarWebhook(req);
  return repo.registrarEvento(event);
}
export async function procesarEventos() {
  if (!mpConfig.habilitado) return;
  await repo.recuperarTrabajos();
  for (let i = 0; i < 4; i++) {
    const event = await repo.tomarEvento();
    if (!event) return;
    try {
      await procesarOrden(event.recurso_id, Number(event.id));
      await repo.completarEvento(event);
    } catch {
      await repo.reintentarEvento(event);
    }
  }
}
export function iniciarProcesamientoPagos() {
  if (!mpConfig.habilitado) return async () => {};
  let running = null;
  const run = () =>
    running ??
    (running = procesarEventos()
      .catch((e) =>
        console.error(
          "No se pudieron procesar notificaciones:",
          e.code ?? e.name,
        ),
      )
      .finally(() => {
        running = null;
      }));
  const timer = setInterval(run, 5000);
  timer.unref();
  run();
  return async () => {
    clearInterval(timer);
    await running;
  };
}
