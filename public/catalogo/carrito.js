import { solicitar } from "./api.js";
import { escapar as e, imagenUrlProducto, imagenProducto } from "./ui.js";
const KEY = "geb.hardware.cart.guest.v1";
const money = (value) => {
  const m = /^(\d+)\.(\d{2})$/.exec(String(value));
  return m ? `$ ${m[1].replace(/\B(?=(\d{3})+(?!\d))/g, ".")},${m[2]}` : "—";
};
function normalized(items) {
  if (!Array.isArray(items) || items.length > 60)
    throw new Error("Revisá la selección del carrito.");
  const map = new Map();
  for (const item of items) {
    if (
      !Number.isSafeInteger(item.productoId) ||
      item.productoId < 1 ||
      !Number.isInteger(item.cantidad) ||
      item.cantidad < 1 ||
      item.cantidad > 10
    )
      throw new Error("Elegí entre 1 y 10 unidades por producto.");
    map.set(item.productoId, (map.get(item.productoId) ?? 0) + item.cantidad);
  }
  if (map.size > 30 || [...map.values()].some((q) => q > 10))
    throw new Error(
      "Podés agregar hasta 30 productos distintos y 10 unidades de cada uno.",
    );
  return [...map].map(([productoId, cantidad]) => ({ productoId, cantidad }));
}
export function iniciarCarrito({
  getSesion,
  toast,
  abrirAuth,
  abrirVista,
  logout,
  revisarPedido,
}) {
  const $ = (s) => document.querySelector(s);
  let guest = [],
    cart = null,
    settings = null,
    busy = false,
    epoch = 0,
    request = 0,
    lastToken = null,
    storageOk = true,
    error = "";
  const token = () =>
    settings?.carritoPersistente && getSesion().user ? getSesion().token : null;
  function readGuest() {
    try {
      return normalized(JSON.parse(localStorage.getItem(KEY) ?? "[]"));
    } catch {
      return [];
    }
  }
  guest = readGuest();
  function storeGuest(items) {
    guest = items;
    try {
      localStorage.setItem(KEY, JSON.stringify(items));
      storageOk = true;
    } catch {
      storageOk = false;
    }
  }
  const currentItems = () =>
    cart?.items?.map((i) => ({
      productoId: i.productoId,
      cantidad: i.cantidad,
    })) ?? guest;
  function render() {
    const signed = Boolean(token()),
      items = cart?.items ?? [],
      count =
        cart?.unidades ??
        (signed ? 0 : guest.reduce((n, i) => n + i.cantidad, 0));
    $("#cart-count").textContent = String(count);
    $("#cart-open").setAttribute(
      "aria-label",
      `Ver carrito, ${count} unidades`,
    );
    $("#cart-error").textContent = error;
    $("#cart-error").hidden = !error;
    const productCount = cart?.cantidadProductos ?? 0;
    $("#cart-summary-count").textContent =
      `${productCount} ${productCount === 1 ? "producto" : "productos"} · ${count} ${count === 1 ? "unidad" : "unidades"}`;
    $("#cart-total").textContent = cart ? money(cart.total) : "—";
    $("#cart-total-label").textContent = cart?.totalParcial
      ? "Total de productos disponibles"
      : "Total de tu selección";
    $("#cart-storage-note").textContent = signed
      ? "Tu carrito está guardado en tu cuenta."
      : storageOk
        ? "Tu selección se conserva en este navegador. Ingresá para guardarla en tu cuenta."
        : "Tu navegador no permitió guardar la selección. Se conservará mientras esta página esté abierta.";
    $("#cart-signin").hidden = signed;
    $("#cart-discard-guest").hidden = !(signed && guest.length);
    $("#cart-refresh").disabled = busy;
    $("#cart-clear").disabled = busy || !currentItems().length;
    $("#cart-checkout").disabled =
      busy || !settings?.pedidosHabilitados || !cart?.disponible;
    $("#cart-checkout").textContent = !settings?.pedidosHabilitados
      ? "Pedidos solo en la demo"
      : signed
        ? "Revisar pedido demo"
        : "Ingresar para reservar";
    $("#cart-lines").setAttribute("aria-busy", String(busy));
    if (busy && !cart)
      $("#cart-lines").innerHTML =
        '<div class="cart-empty"><p>Cargando tu carrito…</p></div>';
    else if (!cart && error)
      $("#cart-lines").innerHTML =
        '<div class="cart-empty"><h2>No pudimos actualizar los precios</h2><p>Tu selección se conserva. Usá Actualizar carrito para reintentar.</p></div>';
    else if (!items.length)
      $("#cart-lines").innerHTML =
        '<div class="cart-empty"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h2l3 12h11l2-8H6M9 20h.01M18 20h.01"/></svg><h2>Tu carrito está esperando</h2><p>Agregá productos del catálogo o las piezas de tu próxima PC.</p><button type="button" class="button primary" data-action="catalog">Explorar productos</button></div>';
    else
      $("#cart-lines").innerHTML = items
        .map((i) => {
          const p = i.producto;
          return `<article class="cart-line">${p ? `<img src="${e(imagenUrlProducto(p))}" data-fallback="./assets/${imagenProducto(p)}.svg" alt="" width="100" height="90" loading="lazy">` : '<div class="cart-missing-image" aria-hidden="true">—</div>'}<div class="cart-line-info"><h2>${e(p?.nombre ?? "Producto no disponible")}</h2><p>${p ? e(p.sku) + " · " + money(i.precioUnitario) + " por unidad / kit" : "El producto ya no está publicado. Podés quitarlo del carrito."}</p><span class="cart-stock ${i.disponible ? "in-stock" : ""}">${i.disponible ? "Disponible" : e(i.motivo)}</span></div><div class="cart-line-controls"><label for="cart-qty-${i.productoId}">Cantidad</label><select id="cart-qty-${i.productoId}" data-cart-quantity="${i.productoId}" ${busy || !p ? "disabled" : ""}>${Array.from({ length: 10 }, (_, n) => `<option value="${n + 1}" ${n + 1 === i.cantidad ? "selected" : ""}>${n + 1}</option>`).join("")}</select><button type="button" class="text-button cart-remove" data-cart-remove="${i.productoId}" aria-label="Quitar ${e(p?.nombre ?? "producto no disponible")}" ${busy ? "disabled" : ""}>Quitar</button></div><strong class="cart-subtotal">${money(i.subtotal)}</strong></article>`;
        })
        .join("");
    $("#cart-availability").hidden = !items.length;
    $("#cart-availability").textContent = cart?.disponible
      ? "Hay stock para esta selección. El carrito no reserva unidades."
      : "Hay productos sin stock o no disponibles. Revisalos antes de continuar.";
  }
  async function load({ merge = true } = {}) {
    const generation = epoch,
      id = ++request,
      currentToken = token();
    busy = true;
    error = "";
    render();
    try {
      let response = await solicitar(
        currentToken ? "/carrito" : "/carrito/cotizar",
        currentToken
          ? { token: currentToken }
          : { method: "POST", body: { items: guest } },
      );
      if (generation !== epoch || id !== request || currentToken !== token())
        return;
      if (currentToken && guest.length && merge) {
        const snapshot = JSON.stringify(guest);
        try {
          response = await solicitar("/carrito/importar", {
            method: "POST",
            token: currentToken,
            body: { items: guest, version: response.data.version },
          });
          if (
            generation !== epoch ||
            id !== request ||
            currentToken !== token()
          )
            return;
          if (
            JSON.stringify(guest) === snapshot &&
            (!storageOk || JSON.stringify(readGuest()) === snapshot)
          )
            storeGuest([]);
          else guest = readGuest();
          toast("Tu selección quedó guardada en tu cuenta.");
        } catch (err) {
          if (err.status === 401) throw err;
          error = "Tu selección de visitante se conserva. " + err.message;
        }
      }
      cart = response.data;
    } catch (err) {
      if (generation !== epoch || id !== request) return;
      cart = null;
      error = err.message;
      if (err.status === 401 && currentToken)
        logout(
          "Tu sesión terminó. Tu carrito de cuenta se conserva; ingresá nuevamente.",
        );
    } finally {
      if (generation === epoch && id === request) {
        busy = false;
        render();
      }
    }
  }
  async function mutate(operation, incoming = []) {
    if (busy) {
      toast("Esperá a que termine la actualización del carrito.");
      return false;
    }
    const generation = epoch,
      actionId = ++request,
      currentToken = token();
    busy = true;
    error = "";
    render();
    try {
      const existing = currentItems(),
        map = new Map(existing.map((i) => [i.productoId, i.cantidad]));
      if (operation === "vaciar") map.clear();
      for (const i of incoming) {
        if (operation === "quitar") map.delete(i.productoId);
        else if (operation === "cantidad") map.set(i.productoId, i.cantidad);
        else map.set(i.productoId, (map.get(i.productoId) ?? 0) + i.cantidad);
      }
      const next = normalized(
        [...map].map(([productoId, cantidad]) => ({ productoId, cantidad })),
      );
      if (currentToken) {
        if (!cart || cart.version === null)
          throw new Error("Actualizá tu carrito antes de modificarlo.");
        let path = "/carrito",
          method = "DELETE",
          body = { version: cart.version };
        if (operation === "agregar") {
          path += "/items";
          method = "POST";
          Object.assign(body, incoming[0]);
        } else if (operation === "varios") {
          path += "/importar";
          method = "POST";
          body.items = incoming.map((i) => ({
            productoId: i.productoId,
            cantidad: map.get(i.productoId),
          }));
        } else if (operation === "cantidad") {
          path += "/items/" + incoming[0].productoId;
          method = "PATCH";
          body.cantidad = incoming[0].cantidad;
        } else if (operation === "quitar")
          path += "/items/" + incoming[0].productoId;
        const { data } = await solicitar(path, {
          method,
          body,
          token: currentToken,
        });
        if (
          generation !== epoch ||
          actionId !== request ||
          currentToken !== token()
        )
          return false;
        cart = data;
      } else {
        storeGuest(next);
        cart = null;
        const { data } = await solicitar("/carrito/cotizar", {
          method: "POST",
          body: { items: next },
        });
        if (
          generation !== epoch ||
          actionId !== request ||
          currentToken !== token()
        )
          return false;
        cart = data;
      }
      return true;
    } catch (err) {
      if (generation !== epoch || actionId !== request) return false;
      error = err.message;
      toast(err.message);
      if (err.status === 401)
        logout("Tu sesión terminó. Ingresá para recuperar tu carrito.");
      else if (err.status === 409) {
        busy = false;
        await load({ merge: false });
        if (generation === epoch) {
          error = err.message;
          render();
        }
      }
      return false;
    } finally {
      if (generation === epoch && actionId === request) {
        busy = false;
        render();
      }
    }
  }
  async function agregar(productoId) {
    if (await mutate("agregar", [{ productoId, cantidad: 1 }]))
      toast("Producto agregado al carrito.");
  }
  document.addEventListener("click", async (event) => {
    const add = event.target.closest("[data-cart-add]");
    if (add) {
      add.disabled = true;
      try {
        await agregar(Number(add.dataset.cartAdd));
      } finally {
        if (add.isConnected) add.disabled = false;
      }
    }
    const remove = event.target.closest("[data-cart-remove]");
    if (remove)
      await mutate("quitar", [
        { productoId: Number(remove.dataset.cartRemove) },
      ]);
  });
  $("#cart-lines").addEventListener("change", async (event) => {
    if (!event.target.matches("[data-cart-quantity]")) return;
    const id = event.target.dataset.cartQuantity;
    await mutate("cantidad", [
      { productoId: Number(id), cantidad: Number(event.target.value) },
    ]);
    $("#cart-qty-" + id)?.focus({ preventScroll: true });
  });
  $("#cart-lines").addEventListener(
    "error",
    (event) => {
      const image = event.target;
      if (image.matches?.("img[data-fallback]")) {
        const fallback = image.dataset.fallback;
        delete image.dataset.fallback;
        image.src = fallback;
      }
    },
    true,
  );
  $("#cart-clear").addEventListener("click", async () => {
    if (window.confirm("¿Vaciar tu carrito?")) await mutate("vaciar");
  });
  $("#cart-refresh").addEventListener("click", () => load());
  $("#cart-signin").addEventListener("click", abrirAuth);
  $("#cart-checkout").addEventListener("click", async () => {
    if (!token()) {
      abrirAuth();
      return;
    }
    await load({ merge: false });
    if (!busy && !error && cart?.disponible) await revisarPedido(cart);
  });
  $("#cart-discard-guest").addEventListener("click", () => {
    if (
      window.confirm(
        "¿Descartar la selección de visitante de este navegador? Tu carrito de cuenta se conserva.",
      )
    ) {
      storeGuest([]);
      load({ merge: false });
    }
  });
  document.addEventListener("geb:sesion", () => {
    if (lastToken === token()) return;
    lastToken = token();
    if (storageOk) guest = readGuest();
    epoch++;
    request++;
    busy = false;
    cart = null;
    error = "";
    render();
    load();
  });
  window.addEventListener("storage", (event) => {
    if (event.key === KEY && !token()) {
      guest = readGuest();
      cart = null;
      load();
    }
  });
  render();
  const ready = (async () => {
    try {
      settings = (await solicitar("/entorno")).data;
      $("#demo-notice").hidden = settings.modo !== "demo";
      lastToken = token();
      epoch++;
    } catch {
      settings = { carritoPersistente: false };
    }
    await load();
  })();
  return {
    abrir: async () => {
      await ready;
      if (!busy) await load();
    },
    agregarComponentes: async (data) => {
      await ready;
      if (data.estado === "incompatible") {
        toast(
          "Corregí las incompatibilidades de tu PC antes de agregar las piezas.",
        );
        return;
      }
      const items = normalized(
        data.componentes
          .filter((p) => !p.incluido)
          .map((p) => ({ productoId: p.productoId, cantidad: p.cantidad })),
      );
      if (
        data.estado === "incompleta" &&
        !window.confirm(
          "La configuración tiene datos o componentes pendientes. ¿Agregar solo las piezas seleccionadas?",
        )
      )
        return;
      if (await mutate("varios", items)) {
        toast(
          data.estado === "incompleta"
            ? "Piezas agregadas; la PC tiene comprobaciones pendientes."
            : "Componentes agregados al carrito.",
        );
        abrirVista();
      }
    },
  };
}
