import { validarProducto } from "../validators/validaciones.js";
import { validarEspecificaciones } from "../validators/especificaciones.js";

export const recursosCompraGamer = {
  productos: "productos",
  detalles: "productos_caracteristicas",
  categorias: "categorias_sub",
  marcas: "marcas",
  compatibilidad: "armado_pc_caracteristicas_plano",
};
const normalizar = (v) => String(v ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
const entero = (v, min = 1, max = 100000) => {
  if (v === null || v === undefined || v === "") return undefined;
  const n = Number(v);
  return Number.isInteger(n) && n >= min && n <= max ? n : undefined;
};
const bool = (v) => [0, "0", false].includes(v) ? false : [1, "1", true].includes(v) ? true : undefined;
const limpiar = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));
const formato = (v) => ({ "ATX": "ATX", "M-ATX": "MICRO-ATX", "MATX": "MICRO-ATX", "MICRO ATX": "MICRO-ATX", "MICRO-ATX": "MICRO-ATX", "ITX": "MINI-ITX", "MINI-ITX": "MINI-ITX", "E-ATX": "E-ATX" })[String(v).trim().toUpperCase()];
const sockets = (v) => [...new Set(String(v ?? "").split(",").map((s) => {
  const m = s.toUpperCase().trim().match(/^(?:LGA\s*)?(AM[1-5]\+?|FM[12]\+?|TR4|TRX4|STR[45]|SP[35]|115[0156]|1200|1700|1851|2011(?:-3|V3)?|2066)\b/);
  if (!m) return undefined;
  return /^\d/.test(m[1]) ? "LGA" + m[1].replace("V3", "-3") : m[1];
}).filter(Boolean))];

function ficha(p, detalle, flat) {
  // Un combo puede estar en la categoría CPU o motherboard, pero representa varios productos.
  if (p.id_categoria === 55) return { especificaciones: null };
  const attrs = new Map((detalle?.caracteristicas ?? []).map((c) => [normalizar(c.etiqueta), c.valor]));
  const val = (k) => attrs.get(normalizar(k));
  const num = (k, min = 1, max = 100000) => entero(val(k), min, max);
  let f;
  switch (p.id_subcategoria) {
    case 27: case 48: {
      const socket = sockets(val("socket") ?? flat.tipo);
      f = { tipo: "procesador", socket: socket.length === 1 ? socket[0] : undefined,
        incluyeCooler: bool(val("incluye cooler cpu")), consumoW: num("tdp predeterminada", 1, 10000),
        graficaIntegrada: bool(val("requiere gpu obligatoria")) === undefined ? undefined : !bool(val("requiere gpu obligatoria")),
        presentacion: /\btray\b/i.test(p.nombre) ? "TRAY" : undefined };
      break;
    }
    case 26: case 49: {
      const socket = sockets(val("socket") ?? flat.cpus);
      f = { tipo: "motherboard", socket: socket.length === 1 ? socket[0] : undefined,
        tipoMemoria: val("tipo de memoria"), formatoMemoria: bool(flat.sodimm) === undefined ? undefined : bool(flat.sodimm) ? "SO-DIMM" : "DIMM",
        ranurasMemoria: num("cantidad de slot de memorias", 1, 8), formatoPlaca: formato(val("factor")),
        puertosSata: num("puertos sata", 0, 20), ranurasNvme: num("cantidad de slot m.2 nvme", 0, 10) };
      const outputs = ["salidas vga", "salidas hdmi", "salidas dvi", "salidas display ports"].map((k) => num(k, 0));
      if (outputs.every((v) => v !== undefined)) f.salidaVideo = outputs.some((v) => v > 0);
      // Los conectores 4+4 se conservan en el origen; no se inventa un EPS de 8 para un conector de 4.
      if (num("conector cpu 4pines plus", 0) > 0) f.eps8 = num("conector cpu 4pines plus", 0, 4);
      break;
    }
    case 15: case 47:
      f = { tipo: "memoria", tipoMemoria: val("tipo"), formatoMemoria: bool(val("tipo sodimm")) === undefined ? undefined : bool(val("tipo sodimm")) ? "SO-DIMM" : "DIMM",
        capacidadGb: num("capacidad", 1, 2048), modulos: num("cantidad de memorias", 1, 8) };
      break;
    case 6: case 62: case 116: {
      const slots = Number(val("espesor de la placa"));
      f = { tipo: "grafica", largoMm: num("largo de la placa", 1, 1000),
        // Una gráfica de 2,5 slots necesita 3 ranuras físicas.
        slots: Number.isFinite(slots) && slots > 0 ? Math.ceil(slots) : undefined,
        consumoW: num("consumo aproximado", 1, 10000), fuenteMinW: num("watts mínimos recomendados", 1, 3000),
        pcie6: num("cantidad pcie de 6 pines", 0, 8), pcie8: num("cantidad pcie de 8 pines", 0, 8), gpu16: num("cantidad pcie de 16 pines", 0, 4) };
      break;
    }
    case 7:
      f = { tipo: "gabinete", formatosPlaca: String(val("factor mother") ?? "").split(",").map(formato).filter(Boolean),
        formatosFuente: String(val("tipo de fuente admitida") ?? "").split(",").map((s) => s.trim().toUpperCase()).filter((v) => ["ATX", "SFX", "SFX-L"].includes(v)),
        gpuMaxMm: num("largo máximo vga", 1, 1000), slots: num("cantidad de slots", 1, 12), coolerMaxMm: num("altura máxima del cooler cpu", 1, 500),
        bahias25: num("unidades 2.5'' soportadas", 0, 30), bahias35: num("unidades 3.5'' soportadas", 0, 30) };
      break;
    case 34:
      f = { tipo: "fuente", potenciaW: num("watts nominal", 1, 3000), formatoFuente: val("formato"),
        eps8: num("conector cpu 4pines plus", 0, 4),
        pcie8: num("conector pcie 2 pines plus", 0, 8), gpu16: num("conector pcie 16 pines 12vhpwr", 0, 4) };
      // Cada 6+2 cuenta una sola vez: los de 6 pines restantes son independientes.
      if (num("conector pcie 6 pines", 0, 8) !== undefined && f.pcie8 !== undefined)
        f.pcie6 = entero(num("conector pcie 6 pines", 0, 8) - f.pcie8, 0, 8);
      break;
    case 36: {
      const tech = normalizar(val("tipo de disipación"));
      const tecnologia = tech === "aire" ? "AIRE" : /liquid|water/.test(tech) ? "LIQUIDA" : undefined;
      f = { tipo: "refrigeracion", tecnologia, sockets: sockets(val("socket compatibles")),
        alturaMm: tecnologia === "AIRE" ? num("altura", 1, 500) : undefined,
        radiadorMm: tecnologia === "LIQUIDA" ? p.nombre.match(/\b(120|140|240|280|360|420)\b/)?.[1] : undefined };
      break;
    }
    case 19: case 81: {
      const physical = String(val("factor") ?? "").trim();
      const m2 = physical.match(/\b(2230|2242|2260|2280|22110)\b/)?.[1];
      const sata = /sata/i.test(String(val("tipo de conexión"))) && ["2.5", "3.5"].includes(physical);
      f = { tipo: "almacenamiento", conexion: sata ? "SATA" : /nvme/i.test(String(val("interfaz")) + String(val("tipo de conexión"))) && m2 ? "NVME" : undefined,
        formato: sata ? physical : m2, capacidadGb: num("capacidad", 1, 100000) };
      break;
    }
    default: return { especificaciones: null };
  }
  try {
    return { especificaciones: validarEspecificaciones({ ...limpiar(f), demostracion: false }) };
  } catch (error) {
    return { especificaciones: null, pendiente: { id: p.id_producto, tipo: f.tipo, campos: error.details?.map((e) => e.field) ?? ["ficha"] } };
  }
}

export function prepararCompraGamer(datos, consultadoEn) {
  for (const key of Object.keys(recursosCompraGamer))
    if (!Array.isArray(datos[key]) || !datos[key].length) throw new Error(`La fuente ${key} está vacía o no es válida`);
  if (!Number.isFinite(Date.parse(consultadoEn))) throw new Error("Fecha de captura inválida");
  const index = (rows, key) => new Map(rows.map((p) => [p[key], p]));
  const categorias = index(datos.categorias, "id"), marcas = index(datos.marcas, "id"), detalles = index(datos.detalles, "id_producto"), flats = index(datos.compatibilidad, "id_producto");
  const productos = [], omitidos = [], fichasPendientes = [], ids = new Set();
  for (const raw of datos.productos) {
    if (![5, 55].includes(raw.id_categoria) || !(raw.precioEspecial > 0)) {
      omitidos.push({ id: raw.id_producto, nombre: raw.nombre, motivo: "Servicio interno o registro sin precio positivo" });
      continue;
    }
    if (!Number.isSafeInteger(raw.id_producto) || raw.id_producto < 1 || ids.has(raw.id_producto)) throw new Error("ID de origen inválido o repetido");
    ids.add(raw.id_producto);
    const detalle = detalles.get(raw.id_producto), flat = flats.get(raw.id_producto) ?? {};
    const { especificaciones, pendiente } = ficha(raw, detalle, flat);
    if (pendiente) fichasPendientes.push(pendiente);
    const atributos = (detalle?.caracteristicas ?? []).map((c) => `${c.etiqueta}: ${c.tipo === "booleano" ? bool(c.valor) === true ? "Sí" : bool(c.valor) === false ? "No" : c.valor : c.valor}${c.unidades ? " " + c.unidades : ""}.`).join(" ");
    const nombre = String(raw.nombre ?? "").trim();
    const categoria = categorias.get(raw.id_subcategoria)?.nombre.trim();
    const producto = validarProducto({ nombre, categoria, precio: raw.precioEspecial,
      marca: marcas.get(raw.id_marca)?.nombre.trim() ?? "Sin especificar", sku: `CG-${raw.id_producto}`,
      descripcion: Array.from(atributos || nombre).slice(0, 2000).join(""),
      imagen: especificaciones?.tipo === "refrigeracion" ? "procesador" : especificaciones?.tipo ?? "hero",
      activo: raw.vendible === 1, especificaciones });
    const imagenes = [...(raw.imagenes ?? [])].sort((a, b) => a.orden - b.orden).map(({ nombre: image }) => {
      const url = image.startsWith("/") ? `https://imagenes.compragamer.com${image}` : `https://imagenes.compragamer.com/productos/compragamer_Imganen_general_${image}.jpg`;
      const parsed = new URL(url);
      if (parsed.origin !== "https://imagenes.compragamer.com" || /[<>"']/.test(url)) throw new Error("Imagen de origen inválida");
      return url;
    });
    productos.push({ ...producto, origen: { tienda: "compragamer", id: raw.id_producto,
      url: `https://compragamer.com/producto/${nombre.replace(/[^\w]+/g, "_")}_${raw.id_producto}`,
      consultadoEn, moneda: "ARS", tipoPrecio: "Transferencia o depósito", precioLista: raw.precioLista,
      codigos: raw.codigo_principal ?? [], disponible: raw.vendible === 1 && raw.stock > 0,
      outlet: raw.es_outlet === true, imagenes, caracteristicas: detalle?.caracteristicas ?? [] } });
  }
  if (!productos.length) throw new Error("La importación no contiene productos válidos");
  return { version: 1, fuente: "compragamer", consultadoEn, productos, resumen: {
    recibidos: datos.productos.length, productos: productos.length, activos: productos.filter((p) => p.activo).length,
    categorias: new Set(productos.map((p) => p.categoria)).size,
    fichas: productos.filter((p) => p.especificaciones).length,
    fichasPorTipo: Object.fromEntries([...new Set(productos.map((p) => p.especificaciones?.tipo).filter(Boolean))].map((t) => [t, productos.filter((p) => p.especificaciones?.tipo === t).length])),
    omitidos, fichasPendientes } };
}
