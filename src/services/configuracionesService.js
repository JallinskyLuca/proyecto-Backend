import configuraciones from "../repositories/configuracionesRepository.js";
import {
  validarSeleccion,
  validarEspecificaciones,
  camposSeleccion,
} from "../validators/especificaciones.js";
import { comprobarPc } from "./compatibilidadPc.js";
import { aCentavos, importe } from "../utils/importes.js";
import ApiError from "../utils/ApiError.js";
const roles = Object.entries(camposSeleccion).map(([campo, tipo]) => [
  tipo,
  campo,
]);
const alcance = "procesador_motherboard_memoria";
function fichaActual(p) {
  try {
    return validarEspecificaciones(p.especificaciones ?? null);
  } catch {
    throw new ApiError(
      409,
      "Una ficha técnica del catálogo necesita revisión",
      [
        {
          field: "especificaciones",
          message: `Revisá la ficha del producto #${p.id}`,
        },
      ],
    );
  }
}
function precioActual(p) {
  let cents;
  try {
    cents = aCentavos(p.precio);
  } catch {
    cents = 0n;
  }
  if (cents < 1n)
    throw new ApiError(
      409,
      "Un precio del catálogo no se puede cotizar en centavos",
      [
        {
          field: "precio",
          message: `Revisá el precio del producto #${p.id}`,
        },
      ],
    );
  return cents;
}
export async function listarOpciones() {
  const data = {
    procesadores: [],
    motherboards: [],
    memorias: [],
    graficas: [],
    gabinetes: [],
    fuentes: [],
    refrigeraciones: [],
    almacenamientos: [],
  };
  const grupos = {
    procesador: "procesadores",
    motherboard: "motherboards",
    memoria: "memorias",
    grafica: "graficas",
    gabinete: "gabinetes",
    fuente: "fuentes",
    refrigeracion: "refrigeraciones",
    almacenamiento: "almacenamientos",
  };
  for (const p of await configuraciones.listarOpciones()) {
    const especificaciones = fichaActual(p);
    if (!especificaciones) continue;
    data[grupos[especificaciones.tipo]].push({
      id: p.id,
      nombre: p.nombre,
      sku: p.sku,
      imagen: p.imagen,
      origen: p.origen ?? null,
      stock: p.stockDisponible ?? p.stock,
      precio: importe(precioActual(p)),
      especificaciones,
    });
  }
  return { alcance: "pc_por_componentes", moneda: "ARS", ...data };
}
export async function validarConfiguracion(body) {
  const seleccion = validarSeleccion(body);
  const elegidos = roles.filter(([, key]) => seleccion[key] !== undefined);
  // Una sola lectura obtiene precios, fichas, estado y stock de la misma vista SQL.
  const rows = await configuraciones.obtenerSeleccion(
    elegidos.map(([, key]) => seleccion[key]),
  );
  if (rows.length !== elegidos.length || rows.some((p) => !p.activo))
    throw new ApiError(
      404,
      "Uno de los productos seleccionados no existe o está inactivo",
    );
  const errores = [],
    pendientes = [],
    advertencias = [],
    componentes = [];
  const porTipo = {};
  let total = 0n;
  for (const [tipo, campo] of elegidos) {
    const p = rows.find((p) => p.id === seleccion[campo]);
    const especificaciones = fichaActual(p),
      cantidad =
        tipo === "memoria"
          ? seleccion.cantidadMemorias
          : tipo === "almacenamiento"
            ? seleccion.cantidadAlmacenamiento
            : 1;
    const precio = precioActual(p),
      subtotal = precio * BigInt(cantidad);
    total += subtotal;
    componentes.push({
      tipo,
      productoId: p.id,
      nombre: p.nombre,
      sku: p.sku,
      imagen: p.imagen,
      cantidad,
      stock: p.stockDisponible ?? p.stock,
      precioUnitario: importe(precio),
      subtotal: importe(subtotal),
      especificaciones,
    });
    if (!especificaciones)
      errores.push({
        codigo: "FICHA_FALTANTE",
        campo,
        message: `${p.nombre} no tiene ficha técnica para el armador.`,
      });
    else if (especificaciones.tipo !== tipo)
      errores.push({
        codigo: "TIPO_INCORRECTO",
        campo,
        message: `${p.nombre} no está definido como ${tipo}.`,
      });
    else porTipo[tipo] = especificaciones;
    if ((p.stockDisponible ?? p.stock) < cantidad)
      advertencias.push({
        codigo: "STOCK_INSUFICIENTE",
        campo,
        message: `${p.nombre}: necesitás ${cantidad} y hay ${p.stockDisponible ?? p.stock} disponibles.`,
      });
  }
  const { procesador: cpu, motherboard: mb, memoria: ram } = porTipo;
  if (seleccion.plataformaMemoria) {
    for (const [ficha, campo, nombre] of [
      [mb, "motherboardId", "La motherboard"],
      [ram, "memoriaId", "La memoria"],
    ]) {
      if (ficha && ficha.tipoMemoria !== seleccion.plataformaMemoria)
        errores.push({
          codigo: "PLATAFORMA_MEMORIA_INCOMPATIBLE",
          campo,
          message: `${nombre} es ${ficha.tipoMemoria} y elegiste una PC ${seleccion.plataformaMemoria}.`,
        });
    }
  }
  if (cpu && mb && cpu.socket !== mb.socket)
    errores.push({
      codigo: "SOCKET_INCOMPATIBLE",
      campo: "motherboardId",
      message: `El procesador usa ${cpu.socket} y la motherboard usa ${mb.socket}.`,
    });
  if (mb && ram) {
    if (mb.tipoMemoria !== ram.tipoMemoria)
      errores.push({
        codigo: "MEMORIA_INCOMPATIBLE",
        campo: "memoriaId",
        message: `La memoria es ${ram.tipoMemoria} y la motherboard admite ${mb.tipoMemoria}.`,
      });
    if (mb.formatoMemoria !== ram.formatoMemoria)
      errores.push({
        codigo: "FORMATO_INCOMPATIBLE",
        campo: "memoriaId",
        message: `La memoria es ${ram.formatoMemoria} y la motherboard usa ${mb.formatoMemoria}.`,
      });
    if (ram.modulos * seleccion.cantidadMemorias > mb.ranurasMemoria)
      errores.push({
        codigo: "RANURAS_INSUFICIENTES",
        campo: "cantidadMemorias",
        message: `La selección ocupa ${ram.modulos * seleccion.cantidadMemorias} ranuras y la motherboard tiene ${mb.ranurasMemoria}.`,
      });
    if (mb.memoriaMaxGb === undefined)
      pendientes.push({
        codigo: "CAPACIDAD_MAXIMA_DESCONOCIDA",
        campo: "motherboardId",
        message: "Falta confirmar la RAM máxima admitida por la motherboard.",
      });
    else if (ram.capacidadGb * seleccion.cantidadMemorias > mb.memoriaMaxGb)
      errores.push({
        codigo: "CAPACIDAD_EXCEDIDA",
        campo: "cantidadMemorias",
        message: `La selección suma ${ram.capacidadGb * seleccion.cantidadMemorias} GB y la motherboard admite hasta ${mb.memoriaMaxGb} GB.`,
      });
  }
  if (componentes.some((p) => p.especificaciones?.demostracion))
    advertencias.push({
      codigo: "DATOS_DEMOSTRACION",
      message:
        "Esta selección incluye fichas de demostración. Confirmá los modelos y sus especificaciones reales antes de comprar.",
    });
  const pc = comprobarPc(porTipo, seleccion, errores, pendientes);
  if (pc.refrigeracion?.origen === "incluido") {
    const cpuLine = componentes.find((p) => p.tipo === "procesador");
    componentes.push({
      tipo: "coolerIncluido",
      productoId: cpuLine.productoId,
      nombre: pc.refrigeracion.nombre,
      sku: cpuLine.sku,
      imagen: "procesador",
      cantidad: 1,
      stock: cpuLine.stock,
      precioUnitario: "0.00",
      subtotal: "0.00",
      incluido: true,
      especificaciones: null,
    });
  }
  let presupuesto = null;
  if (seleccion.presupuesto !== undefined) {
    const limite = aCentavos(seleccion.presupuesto);
    if (limite < 1n)
      throw new ApiError(400, "El presupuesto debe ser de al menos un centavo");
    presupuesto = {
      limite: importe(limite),
      superado: total > limite,
      sobrante: importe(total < limite ? limite - total : 0n),
      excedente: importe(total > limite ? total - limite : 0n),
    };
  }
  advertencias.push({
    codigo: "ALCANCE_BASICO",
    message:
      "Se verifican las reglas cargadas en las fichas. Confirmá soporte de CPU/BIOS, QVL, montaje térmico, cables exactos y restricciones compartidas de puertos con los fabricantes. La potencia estimada es orientativa, no una medición ni certificación.",
  });
  return {
    alcance: seleccion.modo === "basico" ? alcance : "pc_por_componentes",
    seleccion,
    estado: errores.length
      ? "incompatible"
      : pendientes.length
        ? "incompleta"
        : "compatible",
    compatible: errores.length ? false : pendientes.length ? null : true,
    completo:
      seleccion.modo === "completo" && !pendientes.length && !errores.length,
    disponible: !advertencias.some((a) => a.codigo === "STOCK_INSUFICIENTE"),
    moneda: "ARS",
    total: importe(total),
    capacidadMemoriaGb: ram
      ? ram.capacidadGb * seleccion.cantidadMemorias
      : null,
    componentes,
    errores,
    advertencias,
    pendientes,
    presupuesto,
    ...pc,
    consultadoEn: new Date().toISOString(),
  };
}
