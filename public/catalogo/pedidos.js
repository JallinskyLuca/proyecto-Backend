import { solicitar, solicitarPdf } from "./api.js";
import { guardarPdf } from "./pdf.js";
import { escapar as e } from "./ui.js";
import { checkoutUrl } from "./checkout-url.js";
const money = (v) => {
  const m = /^(\d+)\.(\d{2})$/.exec(String(v));
  return m ? `$ ${m[1].replace(/\B(?=(\d{3})+(?!\d))/g, ".")},${m[2]}` : "—";
};
const fecha = (v) =>
  new Intl.DateTimeFormat("es-AR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "America/Argentina/Buenos_Aires",
    hourCycle: "h23",
  }).format(new Date(v));
const itemsHtml = (items) =>
  `<ul class="order-items">${items.map((i) => `<li><div>${e(i.nombre ?? i.producto?.nombre ?? "Producto")}<small>${i.cantidad} × ${money(i.precioUnitario)} · ${e(i.sku ?? i.producto?.sku ?? "")}</small></div><strong>${money(i.subtotal)}</strong></li>`).join("")}</ul>`;
export function iniciarPedidos({
  getSesion,
  abrirAuth,
  abrirVista,
  actualizarCarrito,
  toast,
  logout,
}) {
  const $ = (s) => document.querySelector(s),
    dialog = $("#order-review");
  let config = null,
    page = 1,
    pagination = null,
    epoch = 0,
    request = 0,
    busy = false,
    confirmation = null,
    confirming = false,
    expiryTimer = null,
    lastToken = getSesion().token;
  const token = () => (getSesion().user ? getSesion().token : null);
  const showError = (message) => {
    $("#orders-error").textContent = message;
    $("#orders-error").hidden = !message;
  };
  function controls() {
    $("#orders-prev").disabled = busy || !pagination?.hayAnterior;
    $("#orders-next").disabled = busy || !pagination?.haySiguiente;
    $("#orders-refresh").disabled = busy;
    $("#orders-page").textContent = pagination?.total
      ? `Página ${pagination.pagina} de ${pagination.paginas}`
      : "";
  }
  function card(p) {
    const status =
      {
        pendiente: "Reservado",
        confirmado: "Pago de prueba aprobado",
        en_revision: "Requiere revisión",
        cancelado: "Cancelado",
        vencido: "Vencido",
      }[p.estado] ?? "En revisión";
    const note =
      p.estado === "confirmado"
        ? "El backend verificó el pago de prueba y registró la salida en el inventario demo."
        : p.estado === "en_revision"
          ? "El pago necesita revisión. Consultá su estado antes de continuar."
          : p.estado === "pendiente"
            ? `Unidades reservadas hasta el ${fecha(p.venceEn)}. ${p.pago?.estado === "rejected" ? "El pago fue rechazado. Cancelá esta reserva y creá un pedido nuevo para intentarlo otra vez." : p.pago?.estado === "pending" || p.pago?.estado === "in_process" ? "El pago todavía está pendiente de confirmación." : config?.pagosPruebaHabilitados ? "Usá exclusivamente una tarjeta de prueba de Mercado Pago, sin iniciar sesión en el checkout." : "El checkout de Mercado Pago está pendiente de configuración."}`
            : p.estado === "cancelado"
              ? "Cancelaste este pedido. Sus unidades ya están disponibles."
              : "La reserva venció. Sus unidades ya están disponibles.";
    const actions = `${p.estado === "confirmado" ? `<button type="button" class="button secondary" data-order-pdf="${p.id}">Descargar comprobante PDF</button>` : ""}${p.pagoHabilitado ? `<button type="button" class="button primary" data-pay-order="${p.id}">Pagar de prueba</button>` : ""}${config?.pagosPruebaHabilitados ? `<button type="button" class="button secondary" data-reconcile-order="${p.id}">Consultar pago</button>` : ""}${p.estado === "pendiente" ? `<button type="button" class="text-button" data-cancel-order="${p.id}">Cancelar reserva</button>` : ""}`;
    return `<article class="order-card"><div class="order-card-header"><div><h2>Pedido #${p.id}</h2><p class="order-date">${fecha(p.creadoEn)}</p></div><span class="order-state ${e(p.estado)}">${status}</span></div><p class="order-expiry">${e(note)}</p>${p.checkoutEstado === "desconocido" || p.checkoutEstado === "creando" ? '<p class="order-payment-note">Ya se inició un checkout. Consultá el pago para recuperar el intento antes de volver a abrirlo.</p>' : ""}<details><summary>${p.items.length} ${p.items.length === 1 ? "producto" : "productos"} · Ver detalle</summary>${itemsHtml(p.items)}</details><div class="order-card-footer"><div class="order-card-total"><small>Total confirmado · ARS</small>${money(p.total)}</div><div class="order-payment-actions">${actions}</div></div></article>`;
  }
  async function load() {
    clearTimeout(expiryTimer);
    const generation = epoch,
      id = ++request,
      currentToken = token();
    busy = true;
    pagination = null;
    controls();
    showError("");
    $("#orders-list").setAttribute("aria-busy", "true");
    $("#orders-list").innerHTML =
      '<div class="orders-empty">Cargando tus pedidos…</div>';
    try {
      await ready;
      if (generation !== epoch || id !== request) return;
      if (!config)
        throw new Error(
          "No pudimos comprobar el entorno. Recargá la página cuando vuelva la conexión.",
        );
      if (!config?.pedidosHabilitados) {
        $("#orders-list").innerHTML =
          '<div class="orders-empty"><h2>Disponible en la demo</h2><p>Los pedidos de prueba se usan en el entorno de demostración con stock ficticio.</p></div>';
        return;
      }
      if (!currentToken) {
        $("#orders-list").innerHTML =
          '<div class="orders-empty"><h2>Ingresá para ver tus pedidos</h2><p>Desde tu cuenta podés consultar y cancelar tus reservas.</p><button type="button" class="button primary" data-orders-login>Ingresar</button></div>';
        return;
      }
      const r = await solicitar(`/pedidos?pagina=${page}&limite=5`, {
        token: currentToken,
      });
      if (generation !== epoch || id !== request || currentToken !== token())
        return;
      pagination = r.paginacion;
      $("#orders-list").innerHTML = r.data.length
        ? r.data.map(card).join("")
        : '<div class="orders-empty"><h2>Todavía no tenés pedidos</h2><p>Elegí tus productos y revisá el carrito para crear una reserva demo.</p><button type="button" class="button primary" data-action="catalog">Explorar productos</button></div>';
      const deadlines = r.data
        .filter((p) => p.estado === "pendiente")
        .map((p) => new Date(p.venceEn).getTime());
      if (deadlines.length) {
        const remaining = Math.min(...deadlines) - Date.now() + 500;
        expiryTimer = setTimeout(
          () => {
            if (!document.hidden && !$("#pedidos").hidden && !busy) load();
          },
          remaining > 0 ? remaining : 30000,
        );
      }
    } catch (err) {
      if (generation !== epoch || id !== request) return;
      showError(err.message);
      $("#orders-list").innerHTML =
        '<div class="orders-empty"><p>No se pudieron consultar tus pedidos. Usá Actualizar para reintentar.</p></div>';
      if (err.status === 401) logout("Tu sesión terminó. Ingresá de nuevo.");
    } finally {
      if (generation === epoch && id === request) {
        busy = false;
        controls();
        $("#orders-list").setAttribute("aria-busy", "false");
      }
    }
  }
  async function cancelar(id, button) {
    if (
      !window.confirm(
        `¿Cancelar la reserva del pedido #${id}? Sus unidades volverán a estar disponibles.`,
      )
    )
      return;
    const generation = epoch,
      currentToken = token();
    button.disabled = true;
    try {
      const r = await solicitar(`/pedidos/${id}/cancelar`, {
        method: "POST",
        token: currentToken,
        body: {},
      });
      if (generation !== epoch || currentToken !== token()) return;
      toast(
        r.data.estado === "vencido"
          ? "La reserva ya había vencido."
          : "Reserva cancelada.",
      );
      await load();
      await actualizarCarrito();
    } catch (err) {
      if (generation === epoch) {
        showError(err.message);
        if (err.status === 401) logout();
      }
    } finally {
      if (button.isConnected) button.disabled = false;
    }
  }
  $("#orders-list").addEventListener("click", (event) => {
    const pdf = event.target.closest("[data-order-pdf]");
    if (pdf) descargarComprobante(pdf);
    const b = event.target.closest("[data-cancel-order]");
    if (b) cancelar(Number(b.dataset.cancelOrder), b);
    if (event.target.closest("[data-orders-login]")) abrirAuth();
    const pay = event.target.closest("[data-pay-order]"),
      check = event.target.closest("[data-reconcile-order]");
    if (pay || check) operarPago(pay ?? check, Boolean(pay));
  });
  async function descargarComprobante(button) {
    const generation = epoch, currentToken = token();
    button.disabled = true; button.textContent = "Preparando PDF…"; showError("");
    try {
      const file = await solicitarPdf(`/pedidos/${Number(button.dataset.orderPdf)}/pdf`, { token: currentToken });
      if (generation !== epoch || currentToken !== token()) return;
      guardarPdf(file);
      toast("Comprobante listo. Revisá las descargas de tu navegador.");
    } catch (err) {
      if (generation === epoch) {
        showError(err.message);
        if (err.status === 401) logout("Tu sesión terminó. Ingresá de nuevo.");
      }
    } finally {
      if (button.isConnected) { button.disabled = false; button.textContent = "Descargar comprobante PDF"; }
    }
  }
  async function operarPago(button, checkout) {
    const generation = epoch,
      currentToken = token(),
      id = Number(
        checkout ? button.dataset.payOrder : button.dataset.reconcileOrder,
      );
    button.disabled = true;
    showError("");
    try {
      const r = await solicitar(
        `/pedidos/${id}/${checkout ? "checkout" : "conciliar"}`,
        { method: "POST", token: currentToken, body: {} },
      );
      if (generation !== epoch || currentToken !== token()) return;
      if (checkout) {
        let url;
        try {
          url = checkoutUrl(r.data.url);
        } catch {
          throw new Error(
            "El enlace de pago no es válido. Volvé a consultar el pedido.",
          );
        }
        window.location.assign(url);
      } else {
        toast("Estado consultado en Mercado Pago.");
        await load();
        await actualizarCarrito();
      }
    } catch (err) {
      if (generation === epoch) {
        showError(err.message);
        if (err.status === 401) logout("Tu sesión terminó. Ingresá de nuevo.");
      }
    } finally {
      if (button.isConnected) button.disabled = false;
    }
  }
  $("#orders-refresh").addEventListener("click", load);
  $("#orders-prev").addEventListener("click", () => {
    if (!busy && pagination?.hayAnterior) {
      page--;
      load();
    }
  });
  $("#orders-next").addEventListener("click", () => {
    if (!busy && pagination?.haySiguiente) {
      page++;
      load();
    }
  });
  $("#order-review-back").addEventListener("click", () => {
    if (!confirming) {
      dialog.close();
      confirmation = null;
    }
  });
  dialog.addEventListener("cancel", (event) => {
    if (confirming) event.preventDefault();
    else confirmation = null;
  });
  $("#order-confirm").addEventListener("click", async () => {
    if (!confirmation || confirming) return;
    const context = confirmation,
      generation = epoch;
    confirming = true;
    $("#order-confirm").disabled = true;
    $("#order-review-back").disabled = true;
    $("#order-review-error").hidden = true;
    try {
      const r = await solicitar("/pedidos", {
        method: "POST",
        token: context.token,
        body: context.body,
      });
      if (generation !== epoch || context.token !== token()) return;
      dialog.close();
      confirmation = null;
      page = 1;
      toast(`Pedido #${r.data.id} reservado. No se realizó ningún cobro.`);
      abrirVista();
      await actualizarCarrito();
    } catch (err) {
      if (generation !== epoch) return;
      $("#order-review-error").textContent = err.message;
      $("#order-review-error").hidden = false;
      if (err.status === 401) logout("Tu sesión terminó. Ingresá de nuevo.");
      else if (err.status === 409) {
        confirmation = null;
        $("#order-confirm").textContent = "Volvé a revisar el carrito";
        await actualizarCarrito();
      } else $("#order-confirm").textContent = "Reintentar confirmación";
    } finally {
      if (generation === epoch) {
        confirming = false;
        $("#order-confirm").disabled = !confirmation;
        $("#order-review-back").disabled = false;
      }
    }
  });
  document.addEventListener("geb:sesion", () => {
    if (lastToken === token()) return;
    lastToken = token();
    clearTimeout(expiryTimer);
    epoch++;
    request++;
    page = 1;
    pagination = null;
    busy = false;
    confirmation = null;
    confirming = false;
    dialog.close();
    $("#orders-list").innerHTML = "";
    showError("");
    controls();
    if (!$("#pedidos").hidden) load();
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && !$("#pedidos").hidden && !busy) load();
  });
  const ready = solicitar("/entorno")
    .then((r) => {
      config = r.data;
      $("#nav-orders").hidden = !config.pedidosHabilitados;
    })
    .catch(() => {});
  return {
    abrir: () => {
      load();
    },
    revisar: async (cart) => {
      const currentToken = token(),
        generation = epoch;
      await ready;
      if (generation !== epoch || currentToken !== token()) return;
      if (
        !config?.pedidosHabilitados ||
        !cart?.disponible ||
        !cart.items.length
      )
        return;
      if (!token()) {
        abrirAuth();
        return;
      }
      confirmation = {
        token: token(),
        body: {
          version: cart.version,
          revision: cart.revision,
          claveIdempotencia: crypto.randomUUID(),
        },
      };
      $("#order-review-note").textContent =
        `Al confirmar, reservamos estas unidades durante ${config.reservaMinutos} minutos y guardamos sus precios. Es una simulación: no se realizan cobros ni envíos.`;
      $("#order-review-lines").innerHTML = itemsHtml(cart.items);
      $("#order-review-total").textContent = money(cart.total);
      $("#order-review-error").hidden = true;
      $("#order-confirm").textContent = "Confirmar reserva demo";
      $("#order-confirm").disabled = false;
      $("#order-review-back").disabled = false;
      dialog.showModal();
      $("#order-review-back").focus();
    },
  };
}
