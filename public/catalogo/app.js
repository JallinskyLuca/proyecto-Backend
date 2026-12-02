import { solicitar } from "./api.js";
import {
  escapar,
  precio,
  categoria,
  tarjeta,
  fila,
  estadoVacio,
  imagenUrlProducto,
  notaOrigen,
  imagenesLocales,
  saldoStock,
} from "./ui.js";
import { iniciarGestion } from "./gestion.js";
import { iniciarArmador } from "./armador.js";
import { iniciarCarrito } from "./carrito.js";
import { iniciarPedidos } from "./pedidos.js";
import {
  iniciarEditorFichas,
  cargarFicha,
  leerFicha,
  cambiarTipoFicha,
  camposFicha,
  detalleFicha,
} from "./fichas.js";

const $ = (selector) => document.querySelector(selector);
const SESSION_KEY = "geb.hardware.session";
const query = new URLSearchParams(location.search);
const abrirArmadorAlCargar = location.hash === "#armador";
const abrirCarritoAlCargar = location.hash === "#carrito";
const abrirPedidosAlCargar = location.hash === "#pedidos";
const state = {
  buscar: query.get("buscar") ?? "",
  categoria: query.get("categoria") ?? "",
  precioMin: query.get("precioMin") ?? "",
  precioMax: query.get("precioMax") ?? "",
  orden: ["nombre_asc", "precio_asc", "precio_desc", "id_desc"].includes(
    query.get("orden"),
  )
    ? query.get("orden")
    : "nombre_asc",
  pagina: /^[1-9]\d*$/.test(query.get("pagina") ?? "")
    ? Number(query.get("pagina"))
    : 1,
  admin: false,
  incluirInactivos: false,
  user: null,
  token: null,
  categorias: [],
  productos: [],
  paginacion: null,
};
let activeRequest,
  requestNumber = 0,
  editing = null,
  deleting = null,
  authMode = "login",
  toastTimer,
  expiryTimer,
  lastFocus;
try {
  state.token = sessionStorage.getItem(SESSION_KEY);
} catch {
  /* El catálogo también funciona sin almacenamiento del navegador. */
}

function toast(message) {
  clearTimeout(toastTimer);
  $("#toast").textContent = message;
  $("#toast").hidden = false;
  toastTimer = setTimeout(() => {
    $("#toast").hidden = true;
  }, 6000);
}

function openDialog(id) {
  lastFocus = document.activeElement;
  $(`#${id}`).showModal();
}
function closeDialog(id) {
  $(`#${id}`).close();
}
for (const dialog of document.querySelectorAll("dialog")) {
  dialog.addEventListener("click", (event) => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    )
      dialog.close();
  });
  dialog.addEventListener("close", () => {
    if (dialog.id === "auth-dialog") {
      $("#auth-password").value = "";
    }
    if (lastFocus?.isConnected) lastFocus.focus();
  });
}
document.addEventListener("click", (event) => {
  const close = event.target.closest("[data-close]");
  if (close) closeDialog(close.dataset.close);
});

function clearFormErrors(form) {
  for (const item of form.querySelectorAll("[data-error], .form-alert")) {
    item.hidden = true;
    item.textContent = "";
  }
  for (const item of form.querySelectorAll("[aria-invalid]"))
    item.removeAttribute("aria-invalid");
}
function fieldError(form, field, message) {
  const target = form.querySelector(`[data-error="${field}"]`);
  const input = form.elements.namedItem(field);
  if (target) {
    target.textContent = message;
    target.hidden = false;
    if (!target.id) target.id = `${form.id}-${field}-error`;
  }
  if (input) {
    input.setAttribute("aria-invalid", "true");
    if (target) input.setAttribute("aria-describedby", target.id);
  }
}
function showError(form, error, alertSelector) {
  let message = error.message;
  if (error.status === 429)
    message = `Llegaste al límite de intentos. Volvé a intentar ${error.retryAfter ? `en ${Math.max(1, Math.ceil(error.retryAfter / 60))} minuto(s)` : "más tarde"}.`;
  const alert = $(alertSelector);
  alert.textContent = message;
  alert.hidden = false;
  for (const detail of error.details ?? []) {
    if (
      [
        "email",
        "password",
        "nombre",
        "categoria",
        "categoriaId",
        "precio",
        "descripcion",
        "marca",
        "sku",
        "imagen",
        "activo",
        "cantidad",
        "motivo",
        "tipo",
        "passwordActual",
        "passwordNueva",
      ].includes(detail.field) ||
      camposFicha.includes(detail.field)
    )
      fieldError(form, detail.field, detail.message);
  }
  form.querySelector('[aria-invalid="true"]')?.focus();
  if (error.status === 401 && error.protectedRequest)
    logout("Tu sesión terminó. Ingresá nuevamente para continuar.");
  else if (error.status === 403 && error.protectedRequest) {
    toast("Tu cuenta ya no tiene permiso para modificar productos.");
    restoreSession();
  }
}

function renderSession() {
  document.dispatchEvent(new Event("geb:sesion"));
  const admin = state.user?.rol === "admin";
  $("#account-label").textContent = state.user ? "Mi cuenta" : "Ingresar";
  $("#nav-admin").hidden = !admin;
  $("#create-product").hidden = !admin || !state.admin;
  $("#admin-tools").hidden = !admin || !state.admin;
  if (!admin && state.admin) switchView(false);
  if (state.user) {
    $("#account-email").textContent = state.user.email;
    $("#account-avatar").textContent = state.user.email
      .slice(0, 1)
      .toUpperCase();
    $("#account-role").textContent = admin ? "Administrador" : "Usuario";
    $("#account-admin").hidden = !admin;
  }
}

function setSession(result) {
  state.token = result.token;
  state.user = result.data;
  try {
    sessionStorage.setItem(SESSION_KEY, state.token);
  } catch {
    /* La sesión sigue en memoria. */
  }
  scheduleExpiry();
  renderSession();
}
function scheduleExpiry() {
  clearTimeout(expiryTimer);
  try {
    const payload = JSON.parse(
      atob(state.token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")),
    );
    const remaining = payload.exp * 1000 - Date.now();
    if (remaining <= 0) logout("Tu sesión terminó. Podés volver a ingresar.");
    else
      expiryTimer = setTimeout(
        () => logout("Tu sesión terminó. Podés volver a ingresar."),
        Math.min(remaining, 2147483647),
      );
  } catch {
    logout();
  }
}
async function restoreSession() {
  if (!state.token) {
    renderSession();
    return;
  }
  const token = state.token;
  try {
    const result = await solicitar("/auth/me", { token });
    if (token !== state.token) return;
    state.user = result.data;
    scheduleExpiry();
    renderSession();
  } catch (error) {
    if (token !== state.token) return;
    if (error.status === 401)
      logout("Tu sesión terminó. Ingresá nuevamente para continuar.");
    else {
      state.user = null;
      renderSession();
    }
  }
}
function logout(message = "Cerraste tu sesión.") {
  state.user = null;
  state.token = null;
  clearTimeout(expiryTimer);
  try {
    sessionStorage.removeItem(SESSION_KEY);
  } catch {
    /* Sin almacenamiento disponible. */
  }
  for (const dialog of document.querySelectorAll("dialog[open]"))
    dialog.close();
  if (state.admin) switchView(false);
  renderSession();
  if (message) toast(message);
}

function switchView(admin) {
  $("#pedidos").hidden = true;
  $("#nav-orders").classList.remove("is-active");
  if (admin && state.user?.rol !== "admin") return;
  state.admin = admin;
  $("#carrito").hidden = true;
  $("#cart-open").classList.remove("is-active");
  $("#armador").hidden = true;
  $("#productos").hidden = false;
  $("#search-form").hidden = false;
  $("#nav-builder").classList.remove("is-active");
  if (["#armador", "#carrito", "#pedidos"].includes(location.hash))
    history.replaceState(null, "", location.pathname + location.search);
  document.body.classList.toggle("admin-view", admin);
  $("#hero").hidden = admin;
  $("#nav-catalog").classList.toggle("is-active", !admin);
  $("#nav-admin").classList.toggle("is-active", admin);
  $("#catalog-title").textContent = admin
    ? "Administrar productos"
    : "Encontrá tu próximo producto";
  $("#create-product").hidden = !admin;
  $("#admin-tools").hidden = !admin;
  loadCatalog();
  if (admin)
    $("#productos").scrollIntoView({ behavior: "auto", block: "start" });
}

function mostrarArmador() {
  $("#pedidos").hidden = true;
  $("#nav-orders").classList.remove("is-active");
  state.admin = false;
  $("#carrito").hidden = true;
  $("#cart-open").classList.remove("is-active");
  document.body.classList.remove("admin-view");
  $("#hero").hidden = true;
  $("#productos").hidden = true;
  $("#armador").hidden = false;
  $("#search-form").hidden = true;
  $("#nav-catalog").classList.remove("is-active");
  $("#nav-admin").classList.remove("is-active");
  $("#nav-builder").classList.add("is-active");
  history.replaceState(
    null,
    "",
    location.pathname + location.search + "#armador",
  );
  armador.abrir();
  $("#builder-title").focus();
  $("#armador").scrollIntoView({ block: "start", behavior: "auto" });
}
function mostrarCarrito() {
  $("#pedidos").hidden = true;
  $("#nav-orders").classList.remove("is-active");
  for (const dialog of document.querySelectorAll("dialog[open]"))
    dialog.close();
  state.admin = false;
  document.body.classList.remove("admin-view");
  for (const id of ["hero", "productos", "armador", "search-form"])
    $("#" + id).hidden = true;
  $("#carrito").hidden = false;
  for (const id of ["nav-catalog", "nav-admin", "nav-builder"])
    $("#" + id).classList.remove("is-active");
  $("#cart-open").classList.add("is-active");
  history.replaceState(
    null,
    "",
    location.pathname + location.search + "#carrito",
  );
  carrito.abrir();
  $("#cart-title").focus();
  $("#carrito").scrollIntoView({ block: "start", behavior: "auto" });
}

function mostrarPedidos() {
  for (const dialog of document.querySelectorAll("dialog[open]"))
    dialog.close();
  state.admin = false;
  document.body.classList.remove("admin-view");
  for (const id of ["hero", "productos", "armador", "carrito", "search-form"])
    $("#" + id).hidden = true;
  $("#pedidos").hidden = false;
  for (const id of ["nav-catalog", "nav-admin", "nav-builder", "cart-open"])
    $("#" + id).classList.remove("is-active");
  $("#nav-orders").classList.add("is-active");
  history.replaceState(
    null,
    "",
    location.pathname + location.search + "#pedidos",
  );
  pedidos.abrir();
  $("#orders-title").focus();
  $("#pedidos").scrollIntoView({ block: "start", behavior: "auto" });
}

function syncControls() {
  $("#search-input").value = state.buscar;
  $("#min-price").value = state.precioMin;
  $("#max-price").value = state.precioMax;
  $("#sort-select").value = state.orden;
  for (const radio of document.querySelectorAll('input[name="categoria"]'))
    radio.checked = radio.value === state.categoria;
}
function syncUrl() {
  const params = new URLSearchParams();
  for (const key of ["buscar", "categoria", "precioMin", "precioMax"])
    if (state[key] !== "") params.set(key, state[key]);
  if (state.orden !== "nombre_asc") params.set("orden", state.orden);
  if (state.pagina > 1) params.set("pagina", String(state.pagina));
  history.replaceState(
    null,
    "",
    `${location.pathname}${params.size ? `?${params}` : ""}`,
  );
}
function hasFilters() {
  return Boolean(
    state.buscar ||
    state.categoria ||
    state.precioMin !== "" ||
    state.precioMax !== "",
  );
}
function renderChips() {
  const chips = [];
  if (state.buscar) chips.push(["buscar", `Búsqueda: ${state.buscar}`]);
  if (state.categoria)
    chips.push([
      "categoria",
      categoria(
        state.categorias.find((item) => item.valor === state.categoria)
          ?.nombre ?? state.categoria,
      ),
    ]);
  if (state.precioMin !== "" || state.precioMax !== "")
    chips.push([
      "precio",
      `${state.precioMin === "" ? "Cualquier precio" : `Desde ${precio(state.precioMin)}`}${state.precioMax === "" ? "" : ` hasta ${precio(state.precioMax)}`}`,
    ]);
  $("#active-filters").innerHTML = chips
    .map(
      ([key, label]) =>
        `<button class="filter-chip" type="button" data-action="remove-filter" data-filter="${key}" aria-label="Quitar filtro ${escapar(label)}">${escapar(label)} <span aria-hidden="true">×</span></button>`,
    )
    .join("");
}
async function loadCategories() {
  try {
    const result = await solicitar("/productos/categorias");
    state.categorias = result.data;
    const total = state.categorias.reduce(
      (sum, item) => sum + item.cantidad,
      0,
    );
    const options = [
      { valor: "", nombre: "Todos", cantidad: total },
      ...state.categorias,
    ];
    $("#category-options").innerHTML = options
      .map(
        (item) =>
          `<label class="category-option"><input type="radio" name="categoria" value="${escapar(item.valor)}" ${state.categoria === item.valor ? "checked" : ""}><span>${escapar(categoria(item.nombre))}</span><span class="category-count">${item.cantidad}</span></label>`,
      )
      .join("");
    const selectedCategory = $("#edit-category").value;
    $("#edit-category").innerHTML =
      '<option value="">Elegí una categoría</option>' +
      state.categorias
        .map(
          (item) =>
            `<option value="${Number(item.id)}">${escapar(item.nombre)}</option>`,
        )
        .join("");
    $("#edit-category").value = selectedCategory;
    renderChips();
  } catch {
    $("#category-options").innerHTML =
      '<p class="muted small">No pudimos cargar las categorías.</p>';
  }
}

async function loadCatalog() {
  const number = ++requestNumber;
  activeRequest?.abort();
  activeRequest = new AbortController();
  const signal = activeRequest.signal;
  $("#catalog-content").setAttribute("aria-busy", "true");
  $("#catalog-content").inert = true;
  $("#results-summary").textContent = "Buscando productos…";
  $("#pagination").hidden = true;
  if (!state.productos.length)
    $("#catalog-content").innerHTML =
      `<div class="product-grid" aria-hidden="true">${Array.from({ length: 6 }, () => '<div class="skeleton"><div class="skeleton-image"></div><div class="skeleton-line"></div><div class="skeleton-line short"></div></div>').join("")}</div>`;
  renderChips();
  syncControls();
  syncUrl();
  const params = new URLSearchParams({
    orden: state.orden,
    pagina: state.pagina,
    limite: 6,
  });
  for (const key of ["buscar", "categoria", "precioMin", "precioMax"])
    if (state[key] !== "") params.set(key, state[key]);
  try {
    if (state.admin && state.incluirInactivos)
      params.set("incluirInactivos", "true");
    const result = await solicitar(`/productos?${params}`, {
      signal,
      token: state.admin ? state.token : undefined,
    });
    if (number !== requestNumber) return;
    if (
      result.paginacion.total > 0 &&
      state.pagina > result.paginacion.paginas
    ) {
      state.pagina = result.paginacion.paginas;
      return loadCatalog();
    }
    state.productos = result.data;
    state.paginacion = result.paginacion;
    renderProducts();
  } catch (error) {
    if (signal.aborted || number !== requestNumber) return;
    if (error.protectedRequest && error.status === 401) {
      logout("Tu sesión terminó. Ingresá nuevamente para continuar.");
      return;
    }
    if (error.protectedRequest && error.status === 403) {
      toast("Tu cuenta ya no tiene permisos de administración.");
      restoreSession();
      return;
    }
    state.productos = [];
    state.paginacion = null;
    if (error.status === 400) {
      $("#catalog-content").innerHTML =
        '<div class="empty-state"><h3>Revisá los filtros</h3><p>Hay un valor que no podemos usar para la búsqueda. Restablecé los filtros y volvé a intentar.</p><button class="button secondary" type="button" data-action="clear">Restablecer filtros</button></div>';
      $("#results-summary").textContent = "La búsqueda necesita un ajuste.";
    } else {
      $("#catalog-content").innerHTML = estadoVacio({ error: true });
      $("#results-summary").textContent = "No pudimos completar la búsqueda.";
    }
  } finally {
    if (number === requestNumber) {
      $("#catalog-content").setAttribute("aria-busy", "false");
      $("#catalog-content").inert = false;
    }
  }
}
function renderProducts() {
  const data = state.productos,
    page = state.paginacion;
  if (!page) return;
  const start = page.total ? (page.pagina - 1) * page.limite + 1 : 0;
  const end = Math.min(page.pagina * page.limite, page.total);
  $("#results-summary").textContent = page.total
    ? `Mostrando ${start}–${end} de ${page.total} ${page.total === 1 ? "producto" : "productos"}`
    : "No hay productos para mostrar.";
  $("#catalog-content").innerHTML = !data.length
    ? estadoVacio({ filtered: hasFilters() })
    : state.admin
      ? `<div class="admin-table-wrap"><table class="admin-table"><caption class="sr-only">Productos del catálogo</caption><thead><tr><th scope="col">Producto</th><th scope="col">Categoría</th><th scope="col">Precio</th><th scope="col">Stock</th><th scope="col">Estado</th><th scope="col">Acciones</th></tr></thead><tbody>${data.map(fila).join("")}</tbody></table></div>`
      : `<div class="product-grid">${data.map(tarjeta).join("")}</div>`;
  renderPagination();
}
function renderPagination() {
  const page = state.paginacion;
  $("#pagination").hidden = !page || page.paginas < 2;
  if (!page || page.paginas < 2) return;
  const pages = [];
  for (
    let index = Math.max(1, page.pagina - 1);
    index <= Math.min(page.paginas, page.pagina + 1);
    index++
  )
    pages.push(index);
  $("#pagination").innerHTML =
    `<button class="page-button" type="button" data-page="${page.pagina - 1}" ${page.hayAnterior ? "" : "disabled"}>Anterior</button>${pages.map((index) => `<button class="page-button" type="button" data-page="${index}" aria-label="Página ${index}" ${index === page.pagina ? 'aria-current="page"' : ""}>${index}</button>`).join("")}<span class="page-summary">de ${page.paginas}</span><button class="page-button" type="button" data-page="${page.pagina + 1}" ${page.haySiguiente ? "" : "disabled"}>Siguiente</button>`;
}
function clearFilters() {
  state.buscar = "";
  state.categoria = "";
  state.precioMin = "";
  state.precioMax = "";
  state.pagina = 1;
  $("#price-error").hidden = true;
  loadCatalog();
}

async function showDetail(id) {
  $("#detail-content").innerHTML = '<p class="muted">Cargando producto…</p>';
  openDialog("detail-dialog");
  try {
    const { data } = await solicitar(`/productos/${id}`, {
      token: state.admin ? state.token : undefined,
    });
    $("#detail-content").innerHTML =
      `<div class="detail-layout"><div><div class="detail-image"><img src="${escapar(imagenUrlProducto(data))}" width="600" height="440" alt="${escapar(data.nombre)}"></div>${data.origen ? notaOrigen(data) : '<p class="illustration-note">Imagen ilustrativa.</p>'}</div><div class="detail-info"><p class="product-category">${escapar(data.categoria)}</p><h2 id="detail-title">${escapar(data.nombre)}</h2><p class="product-price">${escapar(precio(data.precio))}</p><p class="stock-label ${(data.stockDisponible ?? data.stock) > 0 ? "available" : ""}">${(data.stockDisponible ?? data.stock) > 0 ? "Disponible · " + saldoStock(data.stockDisponible ?? data.stock) : "Sin stock registrado"}</p><p class="detail-description">${escapar(data.descripcion || "Todavía no se agregó una descripción.")}</p><dl class="product-specs"><div><dt>Marca</dt><dd>${escapar(data.marca)}</dd></div><div><dt>SKU</dt><dd>${escapar(data.sku)}</dd></div><div><dt>Código</dt><dd>#${Number(data.id)}</dd></div>${!data.activo ? "<div><dt>Estado</dt><dd>Inactivo</dd></div>" : ""}</dl><button type="button" class="button secondary full-width" data-close="detail-dialog">Volver al catálogo</button></div></div>`;
    if (data.activo)
      $("#detail-content .detail-info > button").insertAdjacentHTML(
        "beforebegin",
        `<button type="button" class="button primary full-width" data-cart-add="${Number(data.id)}">Agregar al carrito</button>`,
      );
    $("#detail-content .detail-info > button").insertAdjacentHTML(
      "beforebegin",
      detalleFicha(data.especificaciones),
    );
  } catch (error) {
    $("#detail-content").innerHTML =
      '<h2 id="detail-title">No pudimos abrir el producto</h2><p class="muted" id="detail-error-message"></p>';
    $("#detail-error-message").textContent = error.message;
  }
}

function setAuthMode(mode) {
  authMode = mode;
  clearFormErrors($("#auth-form"));
  $("#auth-password").type = "password";
  $("#toggle-password").textContent = "Mostrar";
  $("#toggle-password").setAttribute("aria-label", "Mostrar contraseña");
  const register = mode === "register";
  $("#auth-title").textContent = register
    ? "Creá tu cuenta"
    : "Qué bueno verte";
  $("#auth-description").textContent = register
    ? "Completá tus datos para empezar."
    : "Ingresá con tu cuenta para continuar.";
  $("#login-tab").setAttribute("aria-pressed", String(!register));
  $("#register-tab").setAttribute("aria-pressed", String(register));
  $("#password-help").hidden = !register;
  $("#auth-password").autocomplete = register
    ? "new-password"
    : "current-password";
  $("#auth-submit").textContent = register ? "Crear cuenta" : "Ingresar";
}
$("#login-tab").addEventListener("click", () => setAuthMode("login"));
$("#register-tab").addEventListener("click", () => setAuthMode("register"));
$("#toggle-password").addEventListener("click", () => {
  const show = $("#auth-password").type === "password";
  $("#auth-password").type = show ? "text" : "password";
  $("#toggle-password").textContent = show ? "Ocultar" : "Mostrar";
  $("#toggle-password").setAttribute(
    "aria-label",
    show ? "Ocultar contraseña" : "Mostrar contraseña",
  );
});
$("#account-button").addEventListener("click", () => {
  if (state.user) openDialog("account-dialog");
  else {
    setAuthMode("login");
    openDialog("auth-dialog");
  }
});
$("#account-admin").addEventListener("click", () => {
  closeDialog("account-dialog");
  switchView(true);
});
$("#auth-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  clearFormErrors(form);
  const email = form.elements.email.value.trim(),
    password = form.elements.password.value;
  if (!email || !form.elements.email.validity.valid)
    fieldError(form, "email", "Ingresá un email válido.");
  if (!password.trim()) fieldError(form, "password", "Ingresá tu contraseña.");
  else if (new TextEncoder().encode(password).length > 72)
    fieldError(
      form,
      "password",
      "La contraseña es demasiado larga. Probá con una de hasta 72 bytes.",
    );
  else if (authMode === "register" && Array.from(password).length < 8)
    fieldError(form, "password", "Usá al menos 8 caracteres.");
  if (form.querySelector("[aria-invalid]")) {
    form.querySelector("[aria-invalid]").focus();
    return;
  }
  const button = $("#auth-submit"),
    register = authMode === "register";
  button.disabled = true;
  button.textContent = register ? "Creando cuenta…" : "Ingresando…";
  try {
    if (register)
      await solicitar("/auth/register", {
        method: "POST",
        body: { email, password },
      });
    const result = await solicitar("/auth/login", {
      method: "POST",
      body: { email, password },
    });
    setSession(result);
    closeDialog("auth-dialog");
    form.reset();
    toast(
      register
        ? "Tu cuenta está lista. Ya iniciaste sesión."
        : "Iniciaste sesión correctamente.",
    );
  } catch (error) {
    showError(form, error, "#auth-error");
  } finally {
    button.disabled = false;
    button.textContent = authMode === "register" ? "Crear cuenta" : "Ingresar";
  }
});

async function openEditor(mode, id) {
  if (state.user?.rol !== "admin") return;
  const form = $("#edit-form");
  form.reset();
  cargarFicha(form);
  clearFormErrors(form);
  editing = { mode, id };
  for (const field of form.querySelectorAll("[data-full-field]"))
    field.hidden = mode === "price";
  $("#edit-title").textContent =
    mode === "create"
      ? "Agregar producto"
      : mode === "price"
        ? "Cambiar precio"
        : "Editar producto";
  $("#edit-description").textContent =
    mode === "create"
      ? "Completá los datos para sumarlo al catálogo."
      : mode === "price"
        ? "Actualizá el precio sin modificar los otros datos."
        : "Actualizá los datos del producto.";
  $("#edit-submit").textContent =
    mode === "create" ? "Agregar producto" : "Guardar cambios";
  if (mode !== "create") {
    try {
      const { data } = await solicitar(`/productos/${id}`, {
        token: state.token,
      });
      form.elements.nombre.value = data.nombre;
      form.elements.categoriaId.value = data.categoriaId;
      form.elements.precio.value = data.precio;
      for (const name of ["marca", "sku", "descripcion", "imagen"])
        form.elements[name].value = data[name] ?? "";
      form.elements.activo.checked = data.activo;
      cargarFicha(form, data.especificaciones);
      if (mode === "price") $("#edit-description").textContent = data.nombre;
    } catch (error) {
      toast(error.message);
      return;
    }
  }
  openDialog("edit-dialog");
  form.elements[mode === "price" ? "precio" : "nombre"].focus();
}
$("#create-product").addEventListener("click", () => openEditor("create"));
$("#edit-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  clearFormErrors(form);
  if (!editing) return;
  const body = { precio: Number(form.elements.precio.value) };
  if (
    !form.elements.precio.value.trim() ||
    !Number.isFinite(body.precio) ||
    body.precio <= 0
  )
    fieldError(form, "precio", "Ingresá un precio mayor que cero.");
  if (editing.mode !== "price") {
    body.nombre = form.elements.nombre.value.trim();
    body.categoriaId = Number(form.elements.categoriaId.value);
    body.descripcion = form.elements.descripcion.value.trim();
    body.marca = form.elements.marca.value.trim() || "Sin especificar";
    body.imagen = form.elements.imagen.value;
    body.activo = form.elements.activo.checked;
    body.especificaciones = leerFicha(form);
    if (form.elements.sku.value.trim())
      body.sku = form.elements.sku.value.trim();
    if (!body.nombre)
      fieldError(form, "nombre", "Ingresá el nombre del producto.");
    if (!body.categoriaId)
      fieldError(form, "categoriaId", "Elegí una categoría.");
  }
  if (form.querySelector("[aria-invalid]")) {
    form.querySelector("[aria-invalid]").focus();
    return;
  }
  const operation = { ...editing },
    button = $("#edit-submit");
  button.disabled = true;
  button.textContent = "Guardando…";
  try {
    await solicitar(
      operation.mode === "create" ? "/productos" : `/productos/${operation.id}`,
      {
        method:
          operation.mode === "create"
            ? "POST"
            : operation.mode === "price"
              ? "PATCH"
              : "PUT",
        body,
        token: state.token,
      },
    );
    closeDialog("edit-dialog");
    editing = null;
    if (operation.mode === "create") {
      if (body.activo === false) {
        state.incluirInactivos = true;
        $("#include-inactive").checked = true;
      }
      state.buscar = "";
      state.categoria = "";
      state.precioMin = "";
      state.precioMax = "";
      state.pagina = 1;
      state.orden = "id_desc";
    }
    toast(
      operation.mode === "create"
        ? "Producto agregado al catálogo."
        : operation.mode === "price"
          ? "Precio actualizado."
          : "Producto actualizado.",
    );
    await Promise.all([loadCategories(), loadCatalog()]);
  } catch (error) {
    showError(form, error, "#edit-error");
  } finally {
    button.disabled = false;
    button.textContent =
      operation.mode === "create" ? "Agregar producto" : "Guardar cambios";
  }
});

function askDelete(id) {
  const product = state.productos.find((item) => item.id === id);
  if (!product || state.user?.rol !== "admin") return;
  deleting = id;
  $("#delete-name").textContent = product.nombre;
  $("#delete-error").hidden = true;
  openDialog("delete-dialog");
}
$("#confirm-delete").addEventListener("click", async () => {
  if (!deleting) return;
  const button = $("#confirm-delete");
  button.disabled = true;
  button.textContent = "Desactivando…";
  try {
    await solicitar(`/productos/${deleting}`, {
      method: "DELETE",
      token: state.token,
    });
    closeDialog("delete-dialog");
    deleting = null;
    toast("Producto desactivado. Su historial se conservó.");
    await Promise.all([loadCategories(), loadCatalog()]);
  } catch (error) {
    showError($("#delete-dialog"), error, "#delete-error");
  } finally {
    button.disabled = false;
    button.textContent = "Desactivar producto";
  }
});

$("#search-form").addEventListener("submit", (event) => {
  event.preventDefault();
  state.buscar = $("#search-input").value.trim();
  state.pagina = 1;
  loadCatalog();
});
$("#search-input").addEventListener("search", () => {
  if (!$("#search-input").value) {
    state.buscar = "";
    state.pagina = 1;
    loadCatalog();
  }
});
$("#category-options").addEventListener("change", (event) => {
  state.categoria = event.target.value;
  state.pagina = 1;
  loadCatalog();
});
$("#sort-select").addEventListener("change", (event) => {
  state.orden = event.target.value;
  state.pagina = 1;
  loadCatalog();
});
$("#clear-filters").addEventListener("click", clearFilters);
$("#price-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const min = $("#min-price").value,
    max = $("#max-price").value;
  const error = $("#price-error");
  error.hidden = true;
  if (
    !$("#min-price").validity.valid ||
    !$("#max-price").validity.valid ||
    [min, max].some(
      (value) =>
        value !== "" &&
        (!/^\d+(?:\.\d+)?$/.test(value) ||
          !Number.isFinite(Number(value)) ||
          Number(value) > Number.MAX_SAFE_INTEGER),
    )
  ) {
    error.textContent =
      "Ingresá importes válidos, sin separadores de miles. Podés usar un punto para los decimales.";
    error.hidden = false;
    return;
  }
  if (
    (min !== "" && Number(min) < 0) ||
    (max !== "" && Number(max) < 0) ||
    (min !== "" && max !== "" && Number(min) > Number(max))
  ) {
    error.textContent =
      "Usá precios positivos y un máximo mayor o igual al mínimo.";
    error.hidden = false;
    return;
  }
  state.precioMin = min;
  state.precioMax = max;
  state.pagina = 1;
  loadCatalog();
});
$("#pagination").addEventListener("click", (event) => {
  const button = event.target.closest("[data-page]");
  if (!button || button.disabled) return;
  state.pagina = Number(button.dataset.page);
  loadCatalog();
  $("#productos").scrollIntoView({ block: "start", behavior: "auto" });
});
document.addEventListener("click", (event) => {
  const target = event.target.closest("[data-action]");
  if (!target) return;
  const action = target.dataset.action,
    id = Number(target.dataset.id);
  if (action === "detail") showDetail(id);
  else if (action === "edit" || action === "price") openEditor(action, id);
  else if (action === "delete") askDelete(id);
  else if (action === "catalog") switchView(false);
  else if (action === "admin") switchView(true);
  else if (action === "armador") mostrarArmador();
  else if (action === "cart") mostrarCarrito();
  else if (action === "retry") Promise.all([loadCategories(), loadCatalog()]);
  else if (action === "clear") clearFilters();
  else if (action === "remove-filter") {
    if (target.dataset.filter === "precio") {
      state.precioMin = "";
      state.precioMax = "";
    } else state[target.dataset.filter] = "";
    state.pagina = 1;
    loadCatalog();
  }
});

iniciarEditorFichas();
const pedidos = iniciarPedidos({
  getSesion: () => ({ token: state.token, user: state.user }),
  toast,
  logout,
  abrirVista: mostrarPedidos,
  actualizarCarrito: () => carrito.abrir(),
  abrirAuth: () => {
    setAuthMode("login");
    openDialog("auth-dialog");
  },
});
document.addEventListener("click", (event) => {
  if (event.target.closest('[data-action="orders"]')) mostrarPedidos();
});
const carrito = iniciarCarrito({
  getSesion: () => ({ token: state.token, user: state.user }),
  toast,
  abrirVista: mostrarCarrito,
  logout,
  revisarPedido: (cart) => pedidos.revisar(cart),
  abrirAuth: () => {
    setAuthMode("login");
    openDialog("auth-dialog");
  },
});
const armador = iniciarArmador({
  getSesion: () => ({ token: state.token, user: state.user }),
  agregarAlCarrito: (data) => carrito.agregarComponentes(data),
});
$("#spec-type").addEventListener("change", () =>
  cambiarTipoFicha($("#edit-form")),
);
syncControls();
$("#edit-image").innerHTML = imagenesLocales
  .map(
    (value) =>
      `<option value="${value}">${escapar({ hero: "Vista general", grafica: "Placa de video", motherboard: "Motherboard", rele: "Módulo relé", pantalla: "Pantalla OLED", conectividad: "Conectividad USB" }[value] ?? value.charAt(0).toUpperCase() + value.slice(1).replaceAll("-", " "))}</option>`,
  )
  .join("");
iniciarGestion({
  state,
  $,
  toast,
  openDialog,
  closeDialog,
  clearFormErrors,
  fieldError,
  showError,
  logout,
  loadCatalog,
  loadCategories,
});
await Promise.all([restoreSession(), loadCategories(), loadCatalog()]);
if (abrirArmadorAlCargar) mostrarArmador();
if (abrirCarritoAlCargar) mostrarCarrito();
if (abrirPedidosAlCargar) mostrarPedidos();
