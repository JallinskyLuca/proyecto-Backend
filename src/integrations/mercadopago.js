import { MercadoPagoConfig, Order, User } from "mercadopago";
import { mpConfig, checkoutUrl } from "../config/mercadopago.js";
import { aCentavos, importe } from "../utils/importes.js";
import { referenciaPago } from "../utils/referenciaPago.js";
const config = new MercadoPagoConfig({
  accessToken: mpConfig.accessToken,
  options: { timeout: 5000, maxRetries: 0, testToken: true },
});
const orders = new Order(config), user = new User(config);
let identity;
export const referencia = (p) => referenciaPago(p.referencia_pago);
// ORDTST identifica las orders de prueba del flujo actual de Checkout Pro.
export const esOrdenPrueba = (id) => typeof id === "string" && /^ORDTST[A-Z0-9]{20,40}$/.test(id);
export async function verificarVendedor() {
  if (!identity)
    identity = user.get().then((u) => {
      if (String(u.id) !== mpConfig.collectorId || u.site_id !== "MLA" || !u.tags?.includes("test_user"))
        throw new Error("VENDEDOR_NO_ES_DE_PRUEBA");
      return true;
    }).catch((e) => { identity = null; throw e; });
  return identity;
}
export function importeProveedor(value) {
  if (typeof value !== "string" || !/^\d{1,22}(?:\.\d{1,2})?$/.test(value))
    throw Error("IMPORTE_PROVEEDOR_INVALIDO");
  return aCentavos(value);
}
function duracionMs(value) {
  const m = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(value ?? "");
  if (!m || !m.slice(1).some(Boolean)) throw Error("VIGENCIA_INVALIDA");
  const ms = ((Number(m[1] ?? 0) * 24 + Number(m[2] ?? 0)) * 3600 + Number(m[3] ?? 0) * 60 + Number(m[4] ?? 0)) * 1000;
  if (!Number.isSafeInteger(ms) || ms <= 0) throw Error("VIGENCIA_INVALIDA");
  return ms;
}
export function validarOrden(p, pedido, { creacion = false } = {}) {
  if (!esOrdenPrueba(p?.id) || p.type !== "online" || p.processing_mode !== "manual" ||
      p.external_reference !== referencia(pedido) || String(p.user_id) !== mpConfig.collectorId ||
      p.country_code !== "ARG" || p.currency !== "ARS" ||
      importeProveedor(p.total_amount) !== aCentavos(pedido.total))
    throw Error("ORDEN_INVALIDA");
  const created = new Date(p.created_date).getTime();
  if (!Number.isFinite(created) || created + duracionMs(p.expiration_time) > new Date(pedido.venceEn).getTime())
    throw Error("VIGENCIA_INVALIDA");
  if (!Array.isArray(p.items) || p.items.length !== pedido.items.length ||
      new Set(p.items.map((i) => i.external_code)).size !== p.items.length)
    throw Error("ITEMS_INVALIDOS");
  for (const line of pedido.items) {
    const item = p.items.find((i) => i.external_code === String(line.productoId));
    if (!item || item.quantity !== line.cantidad || item.title !== line.nombre ||
        importeProveedor(item.unit_price) !== aCentavos(line.precioUnitario))
      throw Error("ITEMS_INVALIDOS");
  }
  // GET puede omitir checkout_url. La alternativa usa la ruta documentada y el ID ya validado.
  if (creacion && !p.checkout_url) throw Error("URL_CHECKOUT_AUSENTE");
  const url = checkoutUrl(p.checkout_url ?? `https://www.mercadopago.com.ar/checkout/v1/redirect?order_id=${p.id}`);
  const u = new URL(url);
  if (u.pathname !== "/checkout/v1/redirect" || u.searchParams.getAll("order_id").length !== 1 || u.searchParams.get("order_id") !== p.id)
    throw Error("URL_ORDEN_INCORRECTA");
  return { ordenId: p.id, url };
}
export async function crearOrden(pedido) {
  // Margen para que la duración remota no supere el vencimiento de la reserva local.
  const seconds = Math.floor((new Date(pedido.venceEn).getTime() - Date.now()) / 1000) - 30;
  if (seconds < 30) throw Error("RESERVA_POR_VENCER");
  const back = `${mpConfig.origin}/pago/retorno`;
  const p = await orders.create({
    requestOptions: { idempotencyKey: pedido.referencia_pago },
    body: {
      type: "online", processing_mode: "manual", capture_mode: "automatic_async",
      total_amount: importe(aCentavos(pedido.total)), external_reference: referencia(pedido),
      expiration_time: `PT${seconds}S`,
      items: pedido.items.map((i) => ({ external_code: String(i.productoId), title: i.nombre,
        quantity: i.cantidad, unit_price: importe(aCentavos(i.precioUnitario)) })),
      config: {
        online: { success_url: back, pending_url: back, failure_url: back, auto_return: "approved", retries: { allowed: false } },
        payment_method: { max_installments: 1, not_allowed_types: ["ticket", "bank_transfer", "atm", "digital_currency", "prepaid_card"] },
      },
    },
  });
  // Las notificaciones y su secreto se configuran en el panel de la aplicación.
  return validarOrden(p, pedido, { creacion: true });
}
export function obtenerOrden(id) {
  if (!esOrdenPrueba(id)) throw Error("ID_ORDEN_INVALIDO");
  return orders.get({ id });
}
export async function buscarOrdenes(pedido) {
  // Una order solo se crea durante la reserva. Un rango fijo evita perderla al consultar meses después.
  const begin = new Date(new Date(pedido.creadoEn).getTime() - 300000);
  const end = new Date(new Date(pedido.venceEn).getTime() + 300000);
  const r = await orders.search({ options: { begin_date: begin.toISOString(), end_date: end.toISOString(),
    external_reference: referencia(pedido), limit: 5, offset: 0 } });
  if (!Array.isArray(r.data) || Number(r.paging?.total ?? r.data.length) > 5)
    throw Error("DEMASIADAS_ORDENES");
  return r.data.map((p) => { if (!esOrdenPrueba(p.id)) throw Error("ID_ORDEN_INVALIDO"); return p.id; });
}
