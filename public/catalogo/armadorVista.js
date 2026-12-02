import { escapar as e, imagenProducto, imagenUrlProducto } from "./ui.js";
import { resumenFicha } from "./fichas.js";

// El orden de presentación es independiente del contrato de la API.
const pasos = [
  {
    field: "procesadorId",
    key: "procesadores",
    label: "Procesador",
    icon: "cpu",
    title: "Elegí tu procesador",
    help: "Es el punto de partida: define la plataforma de tu PC.",
    required: true,
  },
  {
    field: "motherboardId",
    key: "motherboards",
    label: "Motherboard",
    icon: "mb",
    title: "La base para conectar todo",
    help: "Buscá una placa con el socket y la memoria adecuados para tu procesador.",
    required: true,
  },
  {
    field: "refrigeracionId",
    key: "refrigeraciones",
    label: "Refrigeración",
    icon: "cooler",
    title: "Mantené tu procesador fresco",
    help: "Usá el cooler incluido cuando corresponda o elegí una solución por separado.",
  },
  {
    field: "memoriaId",
    key: "memorias",
    label: "Memoria RAM",
    icon: "ram",
    title: "Dale espacio a tus tareas",
    help: "Elegí memoria del tipo y formato admitidos por tu motherboard.",
    required: true,
    quantity: "cantidadMemorias",
  },
  {
    field: "graficaId",
    key: "graficas",
    label: "Placa de video",
    icon: "gpu",
    title: "Elegí cómo vas a ver tu PC",
    help: "Podés sumar una placa dedicada o usar los gráficos integrados, si tu plataforma los admite.",
  },
  {
    field: "almacenamientoId",
    key: "almacenamientos",
    label: "Almacenamiento",
    icon: "disk",
    title: "Un lugar para todo lo tuyo",
    help: "Elegí dónde instalar el sistema, tus programas y tus archivos.",
    quantity: "cantidadAlmacenamiento",
  },
  {
    field: "fuenteId",
    key: "fuentes",
    label: "Fuente",
    icon: "psu",
    title: "Energía para tu equipo",
    help: "Tené en cuenta la potencia, los conectores y el formato de la fuente.",
  },
  {
    field: "gabineteId",
    key: "gabinetes",
    label: "Gabinete",
    icon: "case",
    title: "La casa de tu próxima PC",
    help: "Revisá el espacio para la placa, la gráfica, el cooler y la fuente.",
  },
];
const paths = {
  cpu: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4m6-4v4M9 18v4m6-4v4M2 9h4m-4 6h4m12-6h4m-4 6h4"/><path d="M9 9h6v6H9z"/>',
  mb: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M7 7h6v6H7zm9 0v8M7 17h10"/>',
  cooler:
    '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="12" cy="12" r="2"/><path d="M12 10c-5-7-8 1-2 2m4 0c7-5-1-8-2-2m0 4c5 7 8-1 2-2m-4 0c-7 5 1 8 2 2"/>',
  ram: '<rect x="2" y="7" width="20" height="9" rx="1"/><path d="M6 10v3m4-3v3m4-3v3m4-3v3M5 16v3m4-3v3m6-3v3m4-3v3"/>',
  gpu: '<rect x="3" y="6" width="18" height="11" rx="2"/><circle cx="9" cy="11.5" r="3"/><circle cx="16" cy="11.5" r="2"/><path d="M5 17v3h9v-3M3 4v15"/>',
  disk: '<rect x="5" y="3" width="14" height="18" rx="2"/><circle cx="12" cy="10" r="4"/><path d="m12 10 4 5M8 18h8"/>',
  psu: '<rect x="3" y="5" width="18" height="15" rx="2"/><circle cx="10" cy="12.5" r="4"/><path d="M17 9v7m-2-3h4M7 2v3m10-3v3"/>',
  case: '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M9 6h6M9 9h6m-6 9h6"/><circle cx="12" cy="14" r="1"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  review: '<path d="M8 4H5v17h14V4h-3M9 2h6v4H9zM8 11h8m-8 5h5"/>',
};
const icon = (name) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true">${paths[name]}</svg>`;
const cents = (price) => {
  const match = /^(\d+)\.(\d{2})$/.exec(String(price));
  return match ? BigInt(match[1]) * 100n + BigInt(match[2]) : 0n;
};
const decimal = (value) =>
  `${value / 100n}.${String(value % 100n).padStart(2, "0")}`;
const normal = (text) =>
  String(text)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

export function iniciarVistaArmador({
  form,
  getOpciones,
  isLoading,
  selected,
  difference,
  matchesPlatform,
  dinero,
  loadSelection,
}) {
  const $ = (s) => document.querySelector(s);
  const layout = $(".pc-workspace");
  const quote = layout.querySelector(".builder-summary");
  let paso = 0,
    limite = 12;
  layout.innerHTML = `
    <aside class="pc-sidebar" aria-label="Componentes de tu PC">
      <div class="pc-sidebar-heading"><h2>Tu configuración</h2><button type="button" class="text-button" id="pc-reset">Reiniciar</button></div>
      <p id="pc-progress-text" class="small muted"></p><div class="pc-progress-track" aria-hidden="true"><span id="pc-progress-bar"></span></div>
      <nav id="pc-steps" aria-label="Pasos del armador"></nav>
      <div class="pc-mobile-step-picker"><label for="pc-current-step">Componente actual</label><select id="pc-current-step">${pasos.map((p, i) => `<option value="${i}">${i + 1}. ${p.label}</option>`).join("")}<option value="8">9. Revisar mi PC</option></select></div>
      <details class="pc-mobile-summary"><summary>Ver selección <span id="pc-mobile-count"></span></summary><nav id="pc-mobile-components" aria-label="Editar componentes elegidos"></nav><button type="button" class="text-button" id="pc-mobile-reset">Reiniciar selección</button></details>
      <div class="pc-sidebar-total"><span>Total de tu selección<small>ARS · precio orientativo</small></span><strong id="pc-total">$ 0,00</strong></div>
      <button type="button" class="button primary" id="pc-review-button">Revisar mi PC <span aria-hidden="true">→</span></button>
      <p class="pc-sidebar-note">Podés guardar una selección con componentes pendientes.</p>
    </aside>
    <div class="pc-main">
      <div class="pc-step-heading"><p id="pc-step-counter" class="pc-eyebrow"></p><h2 id="pc-step-title" tabindex="-1"></h2><p id="pc-step-description" class="muted"></p></div>
      <p id="pc-feedback" class="form-alert" role="alert" hidden></p>
      <div id="pc-selection-stage">
        <div class="pc-toolbar"><div class="pc-search"><label for="pc-search">Buscar un componente</label><div><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="6.5"/><path d="m15 15 5 5"/></svg><input type="search" id="pc-search" placeholder="Nombre o SKU" autocomplete="off"></div></div><div class="pc-sort"><label for="pc-sort">Ordenar por</label><select id="pc-sort"><option value="precio-asc">Menor precio</option><option value="precio-desc">Mayor precio</option><option value="nombre">Nombre A–Z</option></select></div></div>
        <div class="pc-list-meta"><span id="pc-results-count" role="status"></span><label class="pc-filter"><input id="builder-compatible-only" type="checkbox" checked> Ocultar diferencias conocidas</label></div>
        <p id="pc-step-note" class="pc-step-note" hidden></p><div id="pc-step-controls"></div><div id="pc-products" class="pc-products" aria-label="Opciones del componente"></div>
      </div>
      <div id="pc-review-stage" hidden><div id="pc-review-list" class="pc-review-list"></div><div class="field pc-budget-field"><label for="pc-budget">Presupuesto máximo <span class="muted">(opcional, ARS)</span></label><input id="pc-budget" type="number" min="0.01" step="0.01" placeholder="Por ejemplo, 900000" inputmode="decimal"></div></div>
      <div class="pc-navigation"><button id="pc-prev" type="button" class="button secondary" aria-label="Paso anterior">← Anterior</button><div class="pc-mobile-total"><span>Total orientativo · ARS</span><strong id="pc-mobile-total">$ 0,00</strong></div><span id="pc-navigation-hint" class="small muted"></span><button id="pc-next" type="button" class="button primary">Continuar →</button></div>
      <div class="pc-bottom-note"><span>Precios y stock se confirman al comprobar la PC.</span><button id="builder-refresh" type="button" class="text-button">Actualizar opciones</button></div>
    </div>`;
  $("#pc-review-stage").append(quote);
  $(".pc-saved-link").addEventListener("click", (event) => {
    event.preventDefault();
    const heading = $("#saved-builds-title");
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
    heading.scrollIntoView({ behavior: "smooth", block: "start" });
  });
  const value = (name) => form.elements.namedItem(name).value;
  function picked(p) {
    return p.icon === "cooler"
      ? value("refrigeracion") === "incluida" ||
          (value("refrigeracion") === "separada" && Boolean(selected(p.field)))
      : Boolean(selected(p.field));
  }
  function selectionText(p) {
    if (p.icon === "cooler" && value("refrigeracion") === "incluida")
      return "Cooler incluido con el CPU";
    if (!picked(p)) return "Sin seleccionar";
    return selected(p.field)?.nombre ?? "Sin seleccionar";
  }
  function quantity(p) {
    const n = Number(p.quantity ? value(p.quantity) : 1);
    return Number.isInteger(n) && n >= 1 && n <= 8 ? n : 1;
  }
  function subtotal(p) {
    if (
      !picked(p) ||
      (p.icon === "cooler" && value("refrigeracion") === "incluida")
    )
      return 0n;
    return cents(selected(p.field)?.precio) * BigInt(quantity(p));
  }
  function notify(text) {
    $("#pc-feedback").textContent = text;
    $("#pc-feedback").hidden = !text;
  }
  function go(index, focus = true) {
    paso = Math.max(0, Math.min(8, index));
    limite = 12;
    $("#pc-search").value = "";
    notify("");
    render();
    if (focus) {
      $("#pc-step-title").focus({ preventScroll: true });
      $(".pc-main").scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }
  function update(name, nextValue) {
    const input = form.elements.namedItem(name);
    input.value = nextValue;
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }
  function productImage(p) {
    return `<img src="${e(imagenUrlProducto(p))}" data-fallback="./assets/${imagenProducto(p)}.svg" alt="" width="180" height="140" loading="lazy" decoding="async">`;
  }
  function card(p, step) {
    const conflict = difference(step.field, p);
    const active =
      picked(step) &&
      selected(step.field)?.id === p.id &&
      !(step.icon === "cooler" && value("refrigeracion") === "incluida");
    return `<article class="pc-product ${active ? "is-selected" : ""}"><div class="pc-product-image">${productImage(p)}</div><div class="pc-product-body"><div class="pc-product-tags">${active ? '<span class="pc-tag selected">Seleccionado</span>' : ""}${conflict ? `<span class="pc-tag conflict">${e(conflict)}</span>` : ""}${p.especificaciones.demostracion ? '<span class="pc-tag">Ejemplo GEB</span>' : ""}</div><h3>${e(p.nombre)}</h3><p class="pc-product-specs">${e(resumenFicha(p.especificaciones))}</p><p class="pc-product-stock ${p.stock > 0 ? "in-stock" : ""}">${p.stock > 0 ? `${p.stock} en stock` : "Sin stock · podés incluirlo en tu configuración"}</p></div><div class="pc-product-action"><strong>${dinero(p.precio)}</strong><span>Precio por unidad / kit</span><button type="button" class="button ${active ? "secondary" : "primary"}" data-pc-choose="${p.id}" aria-pressed="${active}" aria-label="${active ? "Seleccionado: " : "Elegir "}${e(p.nombre)}">${active ? `${icon("check")} Seleccionado` : "Elegir +"}</button></div></article>`;
  }
  function special(step) {
    const cooling = step.icon === "cooler",
      gpu = step.icon === "gpu";
    if (!cooling && !gpu && step.required) return "";
    let title = "Elegir este componente después",
      detail = "Quedará pendiente en la comprobación final.",
      option = "skip",
      active = !picked(step),
      price = "Pendiente";
    if (
      cooling &&
      selected("procesadorId")?.especificaciones.incluyeCooler === true
    ) {
      title = "Usar el cooler incluido";
      detail = `${selected("procesadorId").especificaciones.coolerIncluidoNombre ?? "Incluido con este procesador"}. Sin sumar otro producto ni costo adicional.`;
      option = "included";
      active = value("refrigeracion") === "incluida";
      price = "$ 0,00";
    } else if (gpu) {
      title = "Continuar sin placa dedicada";
      detail =
        selected("procesadorId")?.especificaciones.graficaIntegrada === true
          ? "Tu procesador declara gráficos integrados. La salida de video también se revisará al comprobar la PC."
          : "La comprobación revisará si tu plataforma puede dar video sin una placa dedicada.";
      price = "$ 0,00";
    }
    return `<article class="pc-special ${active ? "is-selected" : ""}"><div class="pc-special-icon">${icon(step.icon)}</div><div><h3>${e(title)}</h3><p>${e(detail)}</p></div><div class="pc-special-action"><strong>${price}</strong><button type="button" class="button secondary" data-pc-special="${option}" aria-pressed="${active}">${active ? "Seleccionado" : "Elegir"}</button></div></article>`;
  }
  function renderProducts() {
    if (paso === 8) return;
    const step = pasos[paso],
      options = getOpciones();
    const host = $("#pc-products");
    host.setAttribute("aria-busy", String(isLoading()));
    if (!options || isLoading()) {
      host.innerHTML = `<div class="pc-empty"><strong>${isLoading() ? "Cargando componentes…" : "No pudimos cargar los componentes"}</strong><p>${isLoading() ? "Estamos preparando las opciones para tu PC." : "Usá Actualizar opciones para reintentar."}</p></div>`;
      $("#pc-results-count").textContent = "";
      return;
    }
    if (!value("plataformaMemoria")) {
      host.innerHTML =
        '<div class="pc-empty"><strong>¿DDR4 o DDR5?</strong><p>Elegí la memoria de tu PC arriba para ver las piezas de esa plataforma.</p></div>';
      $("#pc-results-count").textContent = "Elegí una plataforma para comenzar";
      return;
    }
    const query = normal($("#pc-search").value.trim());
    const products = (options[step.key] ?? []).filter(
      (p) =>
        matchesPlatform(step.field, p) &&
        normal(`${p.nombre} ${p.sku}`).includes(query) &&
        (!$("#builder-compatible-only").checked ||
          !difference(step.field, p) ||
          selected(step.field)?.id === p.id),
    );
    const order = $("#pc-sort").value;
    products.sort((a, b) =>
      order === "nombre"
        ? a.nombre.localeCompare(b.nombre, "es")
        : (cents(a.precio) < cents(b.precio)
            ? -1
            : cents(a.precio) > cents(b.precio)
              ? 1
              : a.id - b.id) * (order === "precio-desc" ? -1 : 1),
    );
    const visible = products.slice(0, limite);
    const current = products.find(
      (p) => picked(step) && selected(step.field)?.id === p.id,
    );
    if (current && !visible.includes(current)) visible.unshift(current);
    $("#pc-results-count").textContent =
      `${visible.length} de ${products.length} ${products.length === 1 ? "producto" : "productos"}`;
    host.innerHTML =
      (!query ? special(step) : "") +
      visible.map((p) => card(p, step)).join("") +
      (products.length > limite
        ? '<button type="button" class="button secondary pc-more" data-pc-more>Ver más productos</button>'
        : "") +
      (!products.length
        ? '<div class="pc-empty"><strong>No hay productos para mostrar</strong><p>Probá otra búsqueda o desactivá el filtro de diferencias conocidas.</p></div>'
        : "");
  }
  function render() {
    layout.dataset.pcStep = String(paso);
    const previousScroll = $("#pc-steps").scrollLeft;
    const chosen = pasos.filter(picked).length;
    $("#pc-progress-text").textContent = `${chosen} de 8 componentes definidos`;
    $("#pc-mobile-count").textContent = `(${chosen}/8)`;
    $("#pc-progress-bar").style.width = `${(chosen / 8) * 100}%`;
    $("#pc-total").textContent = dinero(
      decimal(pasos.reduce((sum, p) => sum + subtotal(p), 0n)),
    );
    $("#pc-mobile-total").textContent = $("#pc-total").textContent;
    for (const radio of document.querySelectorAll(
      'input[name="pc-platform"]',
    )) {
      radio.checked = radio.value === value("plataformaMemoria");
      radio.disabled = isLoading();
    }
    $("#pc-steps").innerHTML =
      pasos
        .map(
          (p, i) =>
            `<button type="button" class="pc-step-link ${paso === i ? "is-current" : ""} ${picked(p) ? "is-picked" : ""}" data-pc-step="${i}" ${paso === i ? 'aria-current="step"' : ""}><span class="pc-step-icon">${icon(p.icon)}</span><span><strong>${e(p.label)}</strong><small>${e(selectionText(p))}${picked(p) && p.quantity ? ` · ×${quantity(p)}` : ""}</small></span><span class="pc-step-state" aria-hidden="true">${picked(p) ? icon("check") : String(i + 1).padStart(2, "0")}</span></button>`,
        )
        .join("") +
      `<button type="button" class="pc-step-link ${paso === 8 ? "is-current" : ""}" data-pc-step="8" ${paso === 8 ? 'aria-current="step"' : ""}><span class="pc-step-icon">${icon("review")}</span><span><strong>Revisar mi PC</strong><small>Resumen y compatibilidad</small></span><span aria-hidden="true">→</span></button>`;
    $("#pc-current-step").value = String(paso);
    $("#pc-mobile-components").innerHTML = $("#pc-steps").innerHTML;
    const nav = $("#pc-steps");
    nav.scrollLeft = previousScroll;
    const current = nav.querySelector('[aria-current="step"]');
    if (current && nav.scrollWidth > nav.clientWidth) {
      nav.scrollLeft =
        current.offsetLeft -
        nav.offsetLeft -
        (nav.clientWidth - current.offsetWidth) / 2;
    }
    $("#pc-step-counter").textContent =
      paso === 8
        ? "EL ÚLTIMO PASO"
        : `PASO ${String(paso + 1).padStart(2, "0")} DE 08`;
    $("#pc-step-title").textContent =
      paso === 8 ? "Así queda tu próxima PC" : pasos[paso].title;
    $("#pc-step-description").textContent =
      paso === 8
        ? "Revisá cada pieza y comprobá la combinación antes de guardarla."
        : pasos[paso].help;
    $("#pc-selection-stage").hidden = paso === 8;
    $("#pc-review-stage").hidden = paso !== 8;
    $("#pc-prev").disabled = paso === 0;
    $("#pc-next").disabled =
      !getOpciones() ||
      isLoading() ||
      !value("plataformaMemoria") ||
      (paso === 8 && $("#builder-submit").disabled);
    $("#pc-navigation-hint").textContent =
      paso === 8
        ? "Podés editar cualquier componente desde el resumen."
        : paso === 7
          ? "Siguiente: revisar tu PC"
          : `Siguiente: ${pasos[paso + 1].label}`;
    $("#pc-next").textContent =
      paso === 8
        ? $("#builder-submit").disabled && getOpciones()
          ? "Comprobando…"
          : "Comprobar PC"
        : paso === 7
          ? "Revisar mi PC →"
          : !pasos[paso].required && !picked(pasos[paso])
            ? "Elegir después →"
            : "Continuar →";
    if (paso === 8) {
      $("#pc-review-list").innerHTML = pasos
        .map(
          (p, i) =>
            `<div class="pc-review-row"><span class="pc-step-icon">${icon(p.icon)}</span><div><strong>${e(p.label)}</strong><small>${e(selectionText(p))}${picked(p) && p.quantity ? ` · ×${quantity(p)}` : ""}</small></div><span>${picked(p) ? dinero(decimal(subtotal(p))) : "Pendiente"}</span><button type="button" class="text-button" data-pc-step="${i}" aria-label="Editar ${e(p.label)}">Editar</button></div>`,
        )
        .join("");
      $("#pc-budget").value = value("presupuesto");
      return;
    }
    const step = pasos[paso],
      cpu = selected("procesadorId")?.especificaciones;
    const note = $("#pc-step-note");
    note.hidden = step.icon !== "cooler";
    note.textContent = !cpu
      ? "Elegí un procesador para saber si incluye cooler."
      : cpu.incluyeCooler === true
        ? "Este procesador incluye cooler: ya lo contemplamos sin costo extra. También podés elegir otro."
        : cpu.incluyeCooler === false
          ? "Esta presentación no trae cooler. Elegí uno separado o dejalo pendiente."
          : "La ficha no confirma si trae cooler. Dejalo pendiente o elegí uno separado.";
    const liquid =
      step.icon === "cooler" &&
      value("refrigeracion") === "separada" &&
      selected(step.field)?.especificaciones.tecnologia === "LIQUIDA";
    $("#pc-step-controls").innerHTML =
      step.quantity && picked(step)
        ? `<div class="pc-extra-control"><label for="pc-quantity">${step.icon === "ram" ? "Cantidad de unidades / kits (no módulos dentro del kit)" : "Cantidad de unidades del mismo modelo"}</label><select id="pc-quantity" data-pc-field="${step.quantity}">${Array.from({ length: 8 }, (_, i) => `<option value="${i + 1}" ${quantity(step) === i + 1 ? "selected" : ""}>${i + 1}</option>`).join("")}</select></div>`
        : liquid
          ? `<div class="pc-extra-control"><label for="pc-radiator">¿Dónde vas a montar el radiador?</label><select id="pc-radiator" data-pc-field="ubicacionRadiador"><option value="">Elegí una posición</option><option value="superior" ${value("ubicacionRadiador") === "superior" ? "selected" : ""}>Superior</option><option value="frontal" ${value("ubicacionRadiador") === "frontal" ? "selected" : ""}>Frontal</option></select></div>`
          : "";
    renderProducts();
  }
  layout.addEventListener("click", (event) => {
    if (event.target.closest("[data-pc-more]")) {
      const firstNew = limite;
      limite += 12;
      renderProducts();
      $("#pc-products")
        .querySelectorAll("[data-pc-choose]")
        [firstNew]?.focus({ preventScroll: true });
      return;
    }
    const stepButton = event.target.closest("button[data-pc-step]");
    if (stepButton) return go(Number(stepButton.dataset.pcStep));
    const button = event.target.closest("[data-pc-choose], [data-pc-special]");
    if (!button || paso === 8 || isLoading()) return;
    const step = pasos[paso];
    const specialValue = button.dataset.pcSpecial;
    if (step.icon === "cooler") {
      form.elements.refrigeracion.value =
        specialValue === "included"
          ? "incluida"
          : specialValue
            ? "pendiente"
            : "separada";
      if (specialValue) form.elements.ubicacionRadiador.value = "";
    }
    update(step.field, button.dataset.pcChoose ?? "");
    notify("");
    const selector = specialValue
      ? `[data-pc-special="${specialValue}"]`
      : `[data-pc-choose="${button.dataset.pcChoose}"]`;
    $(selector)?.focus({ preventScroll: true });
  });
  layout.addEventListener("change", (event) => {
    if (event.target.matches("[data-pc-field]")) {
      const id = event.target.id;
      update(event.target.dataset.pcField, event.target.value);
      $("#" + id)?.focus({ preventScroll: true });
    }
  });
  layout.addEventListener(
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
  function resetList() {
    limite = 12;
    renderProducts();
  }
  for (const radio of document.querySelectorAll('input[name="pc-platform"]'))
    radio.addEventListener("change", () => {
      update("plataformaMemoria", radio.value);
      go(0, false);
    });
  $("#pc-current-step").addEventListener("change", (event) =>
    go(Number(event.target.value), false),
  );
  $("#pc-mobile-reset").addEventListener("click", () => $("#pc-reset").click());
  $("#pc-search").addEventListener("input", resetList);
  $("#pc-sort").addEventListener("change", resetList);
  $("#builder-compatible-only").addEventListener("change", resetList);
  $("#pc-budget").addEventListener("input", (event) => {
    const input = form.elements.presupuesto;
    input.value = event.target.value;
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  $("#pc-prev").addEventListener("click", () => go(paso - 1));
  $("#pc-next").addEventListener("click", () => {
    if (paso === 8) return $("#builder-submit").click();
    const step = pasos[paso];
    if (step?.required && !picked(step)) {
      notify(`Elegí ${step.label.toLowerCase()} para continuar.`);
      return $("#pc-products button")?.focus();
    }
    go(paso + 1);
  });
  $("#pc-review-button").addEventListener("click", () => go(8));
  $("#pc-reset").addEventListener("click", () => {
    if (
      !window.confirm(
        "¿Reiniciar la selección actual? Tus PCs guardadas se conservan.",
      )
    )
      return;
    loadSelection({});
    go(0);
  });
  return {
    render,
    syncValidation: () => {
      if (paso !== 8) return;
      $("#pc-next").disabled = $("#builder-submit").disabled;
      $("#pc-next").textContent =
        $("#builder-submit").disabled && getOpciones()
          ? "Comprobando…"
          : "Comprobar PC";
    },
    review: () => go(8),
    showField: (field, message) => {
      const index = pasos.findIndex(
        (p) =>
          p.field === field ||
          p.quantity === field ||
          (p.icon === "cooler" &&
            ["refrigeracion", "ubicacionRadiador"].includes(field)),
      );
      go(index < 0 ? 8 : index);
      notify(message);
    },
  };
}
