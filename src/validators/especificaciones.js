import ApiError from "../utils/ApiError.js";
import { camposComponentes } from "./camposComponentes.js";
export function validarEspecificaciones(body) {
  if (body === null) return null;
  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body) ||
    typeof body.tipo !== "string" ||
    !Object.hasOwn(camposComponentes, body.tipo)
  )
    throw new ApiError(400, "Elegí un tipo de componente válido", [
      { field: "especificaciones.tipo", message: "Tipo de ficha no válido" },
    ]);
  const schema = camposComponentes[body.tipo].fields,
    result = { tipo: body.tipo, demostracion: body.demostracion ?? true },
    details = [];
  const error = (key, message) =>
    details.push({ field: "especificaciones." + key, message });
  for (const key of Object.keys(body))
    if (!["tipo", "demostracion", ...Object.keys(schema)].includes(key))
      error(key, "Campo no permitido para este componente");
  if (
    Object.hasOwn(body, "demostracion") &&
    typeof body.demostracion !== "boolean"
  )
    error("demostracion", "Enviar true o false");
  for (const [key, field] of Object.entries(schema)) {
    let value = body[key];
    if (value === undefined) {
      if (field.required) error(key, "Completá " + field.label.toLowerCase());
      continue;
    }
    if (field.type === "number") {
      if (!Number.isInteger(value) || value < field.min || value > field.max)
        error(key, `Enviar un entero entre ${field.min} y ${field.max}`);
      else result[key] = value;
    } else if (field.type === "boolean") {
      if (typeof value !== "boolean") error(key, "Enviar true o false");
      else result[key] = value;
    } else if (field.type === "list") {
      if (
        !Array.isArray(value) ||
        value.length < 1 ||
        value.length > 20 ||
        value.some((v) => typeof v !== "string")
      ) {
        error(key, "Enviar una lista de valores");
        continue;
      }
      value = value.map((v) => v.trim().toUpperCase());
      if (
        new Set(value).size !== value.length ||
        value.some((v) =>
          field.options
            ? !field.options.includes(v)
            : !/^[A-Z0-9][A-Z0-9-]{1,19}$/.test(v),
        )
      )
        error(key, "Revisá los valores admitidos y quitá los repetidos");
      else result[key] = value;
    } else {
      if (
        typeof value !== "string" ||
        !value.trim() ||
        Array.from(value.trim()).length > (field.max ?? 120)
      ) {
        error(key, "Ingresá un texto válido");
        continue;
      }
      value = value.trim();
      if (field.type === "select" || key === "socket")
        value = value.toUpperCase();
      if (field.options && !field.options.includes(value))
        error(key, "Elegí un valor admitido");
      else if (key === "socket" && !/^[A-Z0-9][A-Z0-9-]{1,19}$/.test(value))
        error(key, "Socket inválido");
      else result[key] = value;
    }
  }
  if (
    body.tipo === "memoria" &&
    Number.isInteger(result.capacidadGb) &&
    Number.isInteger(result.modulos) &&
    result.capacidadGb % result.modulos !== 0
  )
    error(
      "capacidadGb",
      "La capacidad debe dividirse en módulos de igual tamaño",
    );
  if (
    body.tipo === "procesador" &&
    result.incluyeCooler !== true &&
    (result.coolerIncluidoNombre !== undefined ||
      result.coolerIncluidoAlturaMm !== undefined)
  )
    error(
      "incluyeCooler",
      "Confirmá que esta presentación incluye cooler antes de completar sus datos",
    );
  if (body.tipo === "refrigeracion") {
    const required =
      result.tecnologia === "AIRE" ? ["alturaMm"] : ["radiadorMm"];
    const forbidden =
      result.tecnologia === "AIRE"
        ? ["radiadorMm", "grosorMm"]
        : ["alturaMm", "ramMaxMm"];
    for (const key of required)
      if (result[key] === undefined)
        error(key, "Dato requerido para este tipo de refrigeración");
    for (const key of forbidden)
      if (result[key] !== undefined)
        error(key, "No corresponde a este tipo de refrigeración");
  }
  if (
    body.tipo === "almacenamiento" &&
    result.conexion &&
    result.formato &&
    (result.conexion === "SATA") !== ["2.5", "3.5"].includes(result.formato)
  )
    error("formato", "Esta versión admite SATA de 2,5/3,5 pulgadas o M.2 NVMe");
  if (details.length)
    throw new ApiError(400, "La ficha técnica no es válida", details);
  return result;
}
export const camposSeleccion = {
  procesadorId: "procesador",
  motherboardId: "motherboard",
  memoriaId: "memoria",
  graficaId: "grafica",
  almacenamientoId: "almacenamiento",
  gabineteId: "gabinete",
  fuenteId: "fuente",
  refrigeracionId: "refrigeracion",
};
export function validarSeleccion(body) {
  const allowed = [
    ...Object.keys(camposSeleccion),
    "cantidadMemorias",
    "cantidadAlmacenamiento",
    "modo",
    "refrigeracion",
    "ubicacionRadiador",
    "presupuesto",
    "plataformaMemoria",
  ];
  if (!body || typeof body !== "object" || Array.isArray(body))
    throw new ApiError(400, "Enviar una selección de componentes");
  const result = {},
    details = [],
    error = (field, message) => details.push({ field, message });
  for (const key of Object.keys(body))
    if (!allowed.includes(key))
      error(key, "Campo no permitido; el precio se consulta en el servidor");
  for (const key of Object.keys(camposSeleccion)) {
    if (
      body[key] === undefined &&
      !["procesadorId", "motherboardId", "memoriaId"].includes(key)
    )
      continue;
    if (!Number.isSafeInteger(body[key]) || body[key] < 1)
      error(key, "Elegí un ID entero positivo");
    else result[key] = body[key];
  }
  const ids = Object.keys(camposSeleccion)
    .filter((k) => result[k])
    .map((k) => result[k]);
  if (new Set(ids).size !== ids.length)
    error("body", "Los componentes deben tener IDs diferentes");
  if (Object.hasOwn(body, "plataformaMemoria")) {
    if (!["DDR4", "DDR5"].includes(body.plataformaMemoria))
      error("plataformaMemoria", "Elegí DDR4 o DDR5");
    else result.plataformaMemoria = body.plataformaMemoria;
  }
  for (const key of ["cantidadMemorias", "cantidadAlmacenamiento"]) {
    result[key] = Object.hasOwn(body, key) ? body[key] : 1;
    if (!Number.isInteger(result[key]) || result[key] < 1 || result[key] > 8)
      error(key, "Elegí de 1 a 8 unidades");
  }
  result.modo =
    body.modo ??
    (Object.keys(result).some((k) =>
      [
        "graficaId",
        "gabineteId",
        "fuenteId",
        "refrigeracionId",
        "almacenamientoId",
      ].includes(k),
    )
      ? "completo"
      : "basico");
  if (Object.hasOwn(body, "modo")) result.modo = body.modo;
  if (!["basico", "completo"].includes(result.modo))
    error("modo", "Elegí basico o completo");
  result.refrigeracion =
    body.refrigeracion ?? (result.refrigeracionId ? "separada" : "pendiente");
  if (Object.hasOwn(body, "refrigeracion"))
    result.refrigeracion = body.refrigeracion;
  if (!["incluida", "separada", "pendiente"].includes(result.refrigeracion))
    error("refrigeracion", "Elegí incluida, separada o pendiente");
  if (result.refrigeracionId && result.refrigeracion !== "separada")
    error(
      "refrigeracionId",
      "No selecciones un cooler separado cuando usás el incluido o está pendiente",
    );
  if (result.refrigeracion === "separada" && !result.refrigeracionId)
    error("refrigeracionId", "Elegí el cooler separado");
  if (body.ubicacionRadiador !== undefined) {
    if (!["superior", "frontal"].includes(body.ubicacionRadiador))
      error("ubicacionRadiador", "Elegí superior o frontal");
    else result.ubicacionRadiador = body.ubicacionRadiador;
  }
  if (body.presupuesto !== undefined) {
    if (
      typeof body.presupuesto !== "number" ||
      !Number.isFinite(body.presupuesto) ||
      body.presupuesto <= 0 ||
      body.presupuesto > Number.MAX_SAFE_INTEGER
    )
      error("presupuesto", "Ingresá un presupuesto positivo");
    else result.presupuesto = body.presupuesto;
  }
  if (
    result.modo === "basico" &&
    (Object.keys(camposSeleccion)
      .slice(3)
      .some((k) => result[k] !== undefined) ||
      result.refrigeracion !== "pendiente" ||
      result.ubicacionRadiador !== undefined)
  )
    error(
      "modo",
      "Usá modo completo para verificar los componentes adicionales.",
    );
  if (
    result.ubicacionRadiador !== undefined &&
    result.refrigeracion !== "separada"
  )
    error(
      "ubicacionRadiador",
      "La posición corresponde a una refrigeración líquida separada.",
    );
  if (details.length)
    throw new ApiError(400, "La selección no es válida", details);
  return result;
}
