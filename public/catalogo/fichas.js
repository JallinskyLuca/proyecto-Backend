import { escapar } from "./ui.js";
import { camposComponentes } from "./campos-componentes.js";
export const camposFicha = [
  "tipo",
  "demostracion",
  ...new Set(
    Object.values(camposComponentes).flatMap((t) => Object.keys(t.fields)),
  ),
].map((k) => "especificaciones." + k);
export function iniciarEditorFichas() {
  const holder = document.querySelector("#spec-fields");
  holder.innerHTML = `<legend>Ficha técnica para el armador</legend><p class="small muted">Completá solo datos conocidos de esta presentación. Un campo vacío queda sin verificar.</p><div class="field"><label for="spec-type">Tipo de componente</label><select id="spec-type" name="especificaciones.tipo"><option value="">Sin ficha técnica</option>${Object.entries(
    camposComponentes,
  )
    .map(([key, t]) => `<option value="${key}">${escapar(t.label)}</option>`)
    .join(
      "",
    )}</select><p class="field-error" data-error="especificaciones.tipo" hidden></p></div><div id="spec-dynamic" class="form-grid"></div><label class="checkbox-field"><input type="checkbox" id="spec-demo" name="especificaciones.demostracion" checked> Ficha de demostración</label><p class="field-error" data-error="especificaciones.demostracion" hidden></p>`;
  holder.addEventListener("change", (event) => {
    if (
      event.target.name === "especificaciones.incluyeCooler" ||
      event.target.name === "especificaciones.tecnologia"
    )
      visibilidad(holder.closest("form"));
  });
}
const valueFrom = (input, field) =>
  field.type === "number"
    ? Number(input.value)
    : field.type === "boolean"
      ? input.value === "true"
      : field.type === "list"
        ? input.value
            .split(",")
            .map((v) => v.trim())
            .filter(Boolean)
        : input.value.trim();
function visibilidad(form) {
  const tipo = form.elements.namedItem("especificaciones.tipo").value;
  const incluido = form.elements.namedItem(
    "especificaciones.incluyeCooler",
  )?.value;
  const tech = form.elements.namedItem("especificaciones.tecnologia")?.value;
  for (const el of form.querySelectorAll("[data-spec-field]")) {
    const key = el.dataset.specField;
    el.hidden =
      (tipo === "procesador" &&
        key.startsWith("coolerIncluido") &&
        incluido !== "true") ||
      (tipo === "refrigeracion" &&
        (tech === "LIQUIDA"
          ? ["alturaMm", "ramMaxMm"].includes(key)
          : ["radiadorMm", "grosorMm"].includes(key)));
  }
}
function render(form, ficha = {}) {
  const tipo = form.elements.namedItem("especificaciones.tipo").value,
    fields = camposComponentes[tipo]?.fields ?? {};
  form.querySelector("#spec-dynamic").innerHTML = Object.entries(fields)
    .map(([key, f]) => {
      const name = "especificaciones." + key,
        id = "spec-" + key,
        v = ficha[key],
        value = Array.isArray(v) ? v.join(", ") : (v ?? "");
      let input;
      if (f.type === "boolean" || f.type === "select") {
        const options =
          f.type === "boolean"
            ? [
                [true, "Sí"],
                [false, "No"],
              ]
            : f.options.map((o) => [o, o]);
        input = `<select id="${id}" name="${name}"><option value="">Sin información</option>${options.map(([val, label]) => `<option value="${val}" ${String(val) === String(value) ? "selected" : ""}>${escapar(label)}</option>`).join("")}</select>`;
      } else
        input = `<input id="${id}" name="${name}" type="${f.type === "number" ? "number" : "text"}" ${f.type === "number" ? `min="${f.min}" max="${f.max}" step="1"` : 'maxlength="300"'} value="${escapar(value)}">`;
      return `<div class="field" data-spec-field="${key}"><label for="${id}">${escapar(f.label)}${f.required ? " *" : ""}</label>${input}${f.type === "list" ? `<small class="muted">Separá con comas. ${escapar(f.options?.join(", ") ?? "Ejemplo: AM4, AM5")}</small>` : ""}<p class="field-error" data-error="${name}" hidden></p></div>`;
    })
    .join("");
  visibilidad(form);
}
export function cambiarTipoFicha(form) {
  render(form);
}
export function cargarFicha(form, ficha = null) {
  form.elements.namedItem("especificaciones.tipo").value = ficha?.tipo ?? "";
  form.elements.namedItem("especificaciones.demostracion").checked =
    ficha?.demostracion ?? true;
  render(form, ficha ?? {});
}
export function leerFicha(form) {
  const tipo = form.elements.namedItem("especificaciones.tipo").value;
  if (!camposComponentes[tipo]) return null;
  const result = {
    tipo,
    demostracion: form.elements.namedItem("especificaciones.demostracion")
      .checked,
  };
  for (const [key, field] of Object.entries(camposComponentes[tipo].fields)) {
    const input = form.elements.namedItem("especificaciones." + key);
    if (input.value !== "" && !input.closest("[data-spec-field]").hidden)
      result[key] = valueFrom(input, field);
  }
  return result;
}
export function resumenFicha(f) {
  if (!f) return "Sin ficha técnica";
  switch (f.tipo) {
    case "procesador":
      return `Socket ${f.socket} · ${f.incluyeCooler === true ? "cooler incluido" : f.incluyeCooler === false ? "sin cooler" : "cooler sin confirmar"}`;
    case "motherboard":
      return `${f.socket} · ${f.tipoMemoria} ${f.formatoMemoria} · ${f.ranurasMemoria} ranuras${f.formatoPlaca ? " · " + f.formatoPlaca : ""}`;
    case "memoria":
      return `${f.tipoMemoria} ${f.formatoMemoria} · ${f.capacidadGb} GB · ${f.modulos} módulos`;
    case "grafica":
      return `${f.largoMm} mm · ${f.slots} ranuras · fuente recomendada ${f.fuenteMinW} W`;
    case "gabinete":
      return `${f.formatosPlaca.join(", ")} · GPU hasta ${f.gpuMaxMm} mm · cooler hasta ${f.coolerMaxMm} mm`;
    case "fuente":
      return `${f.potenciaW} W · ${f.formatoFuente} · ${f.largoMm === undefined ? "largo sin confirmar" : f.largoMm + " mm"}`;
    case "refrigeracion":
      return `${f.tecnologia === "AIRE" ? "Aire · " + f.alturaMm + " mm" : "Líquida · " + f.radiadorMm + " mm"} · ${f.sockets.join(", ")}`;
    case "almacenamiento":
      return `${f.conexion} · ${f.capacidadGb} GB · ${f.formato}`;
  }
}
export function detalleFicha(f) {
  return f
    ? `<div class="detail-tech"><h3>Ficha para el armador</h3><p>${escapar(resumenFicha(f))}</p>${f.demostracion ? "<small>Datos de demostración. Confirmá el modelo y su presentación.</small>" : ""}</div>`
    : "";
}
