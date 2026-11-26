import { escapar } from "./ui.js";
const fields = {
  procesador: ["socket"],
  motherboard: [
    "socket",
    "tipoMemoria",
    "formatoMemoria",
    "ranurasMemoria",
    "memoriaMaxGb",
  ],
  memoria: ["tipoMemoria", "formatoMemoria", "capacidadGb", "modulos"],
};
const numeric = ["ranurasMemoria", "memoriaMaxGb", "capacidadGb", "modulos"];
export const camposFicha = [
  "tipo",
  "socket",
  "tipoMemoria",
  "formatoMemoria",
  ...numeric,
  "demostracion",
].map((k) => "especificaciones." + k);
export function cambiarTipoFicha(form) {
  const tipo = form.elements.namedItem("especificaciones.tipo").value;
  for (const el of form.querySelectorAll("[data-spec-types]"))
    el.hidden = !el.dataset.specTypes.split(" ").includes(tipo);
}
export function cargarFicha(form, ficha = null) {
  for (const name of camposFicha) {
    const input = form.elements.namedItem(name);
    const key = name.split(".")[1];
    if (input.type === "checkbox") input.checked = ficha?.[key] ?? true;
    else
      input.value =
        ficha?.[key] ??
        (key === "tipoMemoria"
          ? "DDR4"
          : key === "formatoMemoria"
            ? "DIMM"
            : "");
  }
  cambiarTipoFicha(form);
}
export function leerFicha(form) {
  const tipo = form.elements.namedItem("especificaciones.tipo").value;
  if (!fields[tipo]) return null;
  const result = {
    tipo,
    demostracion: form.elements.namedItem("especificaciones.demostracion")
      .checked,
  };
  for (const key of fields[tipo]) {
    const value = form.elements.namedItem("especificaciones." + key).value;
    result[key] = numeric.includes(key) ? Number(value) : value.trim();
  }
  return result;
}
export function resumenFicha(ficha) {
  if (!ficha) return "Sin ficha técnica";
  if (ficha.tipo === "procesador") return `Socket ${ficha.socket}`;
  if (ficha.tipo === "motherboard")
    return `${ficha.socket} · ${ficha.tipoMemoria} ${ficha.formatoMemoria} · ${ficha.ranurasMemoria} ranuras · máximo ${ficha.memoriaMaxGb} GB`;
  return `${ficha.tipoMemoria} ${ficha.formatoMemoria} · ${ficha.capacidadGb} GB · ${ficha.modulos} módulos por unidad o kit`;
}
export function detalleFicha(ficha) {
  return ficha
    ? `<div class="detail-tech"><h3>Ficha para el armador</h3><p>${escapar(resumenFicha(ficha))}</p>${ficha.demostracion ? "<small>Datos de demostración. Confirmá la ficha del modelo real.</small>" : ""}</div>`
    : "";
}
