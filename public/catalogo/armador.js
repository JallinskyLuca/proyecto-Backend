import { solicitar } from "./api.js";
import { escapar, imagenProducto } from "./ui.js";
import { resumenFicha } from "./fichas.js";
export const formatoImporte = (value) => {
  const match = /^(\d+)\.(\d{2})$/.exec(String(value));
  return match
    ? `$ ${match[1].replace(/\B(?=(\d{3})+(?!\d))/g, ".")},${match[2]}`
    : "—";
};
export function iniciarArmador() {
  const $ = (s) => document.querySelector(s),
    form = $("#builder-form");
  const groups = [
    [
      "procesadorId",
      "procesadores",
      "#builder-cpu",
      "#builder-cpu-preview",
      "Elegí un procesador",
    ],
    [
      "motherboardId",
      "motherboards",
      "#builder-mb",
      "#builder-mb-preview",
      "Elegí una motherboard",
    ],
    [
      "memoriaId",
      "memorias",
      "#builder-ram",
      "#builder-ram-preview",
      "Elegí una memoria",
    ],
  ];
  let opciones = null,
    loading = false,
    version = 0,
    controller;
  function limpiarResultado() {
    version++;
    controller?.abort();
    $("#builder-result").hidden = true;
    $("#builder-result").innerHTML = "";
    $("#builder-instructions").hidden = false;
    $("#builder-submit").textContent = "Comprobar compatibilidad";
    $("#builder-submit").disabled = loading || !opciones;
  }
  function limpiarErrores() {
    for (const e of form.querySelectorAll("[data-builder-error]")) {
      e.hidden = true;
      e.textContent = "";
    }
    for (const e of form.querySelectorAll("[aria-invalid]"))
      e.removeAttribute("aria-invalid");
  }
  function errorCampo(field, message) {
    const el = form.querySelector(`[data-builder-error="${field}"]`);
    const input = form.elements.namedItem(field);
    if (el) {
      el.textContent = message;
      el.hidden = false;
    }
    if (input) {
      input.setAttribute("aria-invalid", "true");
      if (el) {
        el.id = "builder-error-" + field;
        input.setAttribute("aria-describedby", el.id);
      }
    }
  }
  function previews() {
    for (const [field, key, , target] of groups) {
      const p = opciones?.[key].find(
        (p) => p.id === Number(form.elements.namedItem(field).value),
      );
      $(target).innerHTML = p
        ? `<img src="./assets/${imagenProducto(p)}.svg" alt="" width="64" height="47"><div><p>${escapar(resumenFicha(p.especificaciones))}</p><small>${Number(p.stock)} en stock${p.especificaciones.demostracion ? " · Ficha de demostración" : ""}</small></div>`
        : "";
    }
  }
  async function cargar() {
    if (loading) return;
    loading = true;
    limpiarResultado();
    limpiarErrores();
    $("#builder-load-error").hidden = true;
    $("#builder-refresh").disabled = true;
    for (const [, , selector] of groups) $(selector).disabled = true;
    try {
      const { data } = await solicitar("/configuraciones/opciones");
      opciones = data;
      for (const [, key, selector, , placeholder] of groups) {
        const select = $(selector),
          current = select.value;
        select.innerHTML =
          `<option value="">${placeholder}</option>` +
          data[key]
            .map(
              (p) =>
                `<option value="${Number(p.id)}">${escapar(p.nombre)} · ${escapar(formatoImporte(p.precio))}</option>`,
            )
            .join("");
        select.value = data[key].some((p) => String(p.id) === current)
          ? current
          : "";
      }
      if (groups.some(([, key]) => !data[key].length)) {
        $("#builder-load-error").textContent =
          "Estamos preparando los componentes del armador. Todavía falta completar una de las categorías. Podés actualizar las opciones más tarde.";
        $("#builder-load-error").hidden = false;
      }
      previews();
    } catch (error) {
      opciones = null;
      $("#builder-load-error").textContent =
        "No pudimos cargar los componentes. Comprobá tu conexión y usá «Actualizar opciones».";
      $("#builder-load-error").hidden = false;
    } finally {
      loading = false;
      $("#builder-refresh").disabled = false;
      for (const [, key, selector] of groups)
        $(selector).disabled = !opciones?.[key]?.length;
      $("#builder-submit").disabled =
        !opciones || groups.some(([, key]) => !opciones[key].length);
    }
  }
  form.addEventListener("input", () => {
    limpiarResultado();
    limpiarErrores();
    previews();
  });
  form.addEventListener("change", () => {
    limpiarResultado();
    limpiarErrores();
    previews();
  });
  $("#builder-refresh").addEventListener("click", cargar);
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    limpiarErrores();
    const body = {};
    for (const [field, , , , placeholder] of groups) {
      body[field] = Number(form.elements.namedItem(field).value);
      if (!body[field]) errorCampo(field, placeholder + ".");
    }
    const input = form.elements.cantidadMemorias;
    body.cantidadMemorias = Number(input.value);
    if (
      !input.validity.valid ||
      !Number.isInteger(body.cantidadMemorias) ||
      body.cantidadMemorias < 1 ||
      body.cantidadMemorias > 8
    )
      errorCampo(
        "cantidadMemorias",
        "Elegí entre una y ocho unidades del producto de memoria.",
      );
    if (form.querySelector("[aria-invalid]"))
      return form.querySelector("[aria-invalid]").focus();
    limpiarResultado();
    const request = ++version;
    controller = new AbortController();
    $("#builder-submit").disabled = true;
    $("#builder-submit").textContent = "Comprobando…";
    try {
      const { data } = await solicitar("/configuraciones/validar", {
        method: "POST",
        body,
        signal: controller.signal,
      });
      if (request !== version) return;
      $("#builder-instructions").hidden = true;
      $("#builder-result").innerHTML =
        `<div class="builder-verdict ${data.compatible ? "is-compatible" : "has-conflicts"}"><strong>${data.compatible ? "Compatibilidad básica correcta" : "Revisá esta combinación"}</strong><p>${data.compatible ? "Las fichas cumplen las reglas de socket y memoria de esta primera versión." : "Encontramos diferencias entre los componentes elegidos."}</p></div>${data.errores.length ? `<ul class="builder-conflicts">${data.errores.map((e) => `<li>${escapar(e.message)}</li>`).join("")}</ul>` : ""}<ul class="builder-lines">${data.componentes.map((p) => `<li><div><strong>${escapar(p.nombre)}</strong><small>${Number(p.cantidad)} × ${escapar(formatoImporte(p.precioUnitario))}</small></div><span>${escapar(formatoImporte(p.subtotal))}</span></li>`).join("")}</ul><div class="builder-total"><span>Total de componentes</span><strong>${escapar(formatoImporte(data.total))}</strong></div><p class="builder-stock-result ${data.disponible ? "has-stock" : ""}">${data.disponible ? "Hay stock para esta selección." : "La selección tiene faltantes de stock."}</p>${data.capacidadMemoriaGb !== null ? `<p class="small muted">Memoria seleccionada: ${Number(data.capacidadMemoriaGb)} GB.</p>` : ""}<ul class="builder-warnings">${data.advertencias
          .filter((a) => a.codigo !== "ALCANCE_BASICO")
          .map((a) => `<li>${escapar(a.message)}</li>`)
          .join(
            "",
          )}</ul><p class="builder-price-note">Cotización orientativa en ARS, consultada ahora. No reserva stock ni confirma una compra.</p>`;
      $("#builder-result").hidden = false;
    } catch (error) {
      if (request !== version) return;
      $("#builder-instructions").hidden = true;
      $("#builder-result").innerHTML =
        '<p class="form-alert" role="alert"></p>';
      $("#builder-result").querySelector("p").textContent = error.message;
      $("#builder-result").hidden = false;
      for (const d of error.details ?? [])
        if (
          [
            "procesadorId",
            "motherboardId",
            "memoriaId",
            "cantidadMemorias",
          ].includes(d.field)
        )
          errorCampo(d.field, d.message);
      if (error.status === 404)
        $("#builder-load-error").textContent =
          "Algún componente cambió. Actualizá las opciones para volver a elegir.";
      if (error.status === 404) $("#builder-load-error").hidden = false;
    } finally {
      if (request === version) {
        $("#builder-submit").disabled = false;
        $("#builder-submit").textContent = "Comprobar compatibilidad";
      }
    }
  });
  return {
    abrir: async () => {
      if (!opciones) await cargar();
    },
  };
}
