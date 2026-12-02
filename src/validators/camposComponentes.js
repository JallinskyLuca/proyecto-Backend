// Metadatos públicos compartidos con el editor. Las reglas se ejecutan en el backend.
const n = (label, min = 1, max = 10000, required = false) => ({
  label,
  type: "number",
  min,
  max,
  required,
});
const b = (label) => ({ label, type: "boolean" });
const s = (label, options, required = false) => ({
  label,
  type: "select",
  options,
  required,
});
const t = (label) => ({ label, type: "text", max: 120 });
const a = (label, options, required = false) => ({
  label,
  type: "list",
  options,
  required,
});
const formatos = ["ATX", "MICRO-ATX", "MINI-ITX", "E-ATX"],
  fuentes = ["ATX", "SFX", "SFX-L"];
export const camposComponentes = {
  procesador: {
    label: "Procesador",
    fields: {
      socket: { ...t("Socket"), required: true },
      presentacion: s("Presentación", ["BOX", "TRAY", "OTRA"]),
      incluyeCooler: b("Incluye cooler en esta presentación"),
      coolerIncluidoNombre: t("Nombre del cooler incluido"),
      coolerIncluidoAlturaMm: n("Altura del cooler incluido (mm)"),
      graficaIntegrada: b("Tiene gráficos integrados"),
      consumoW: n("Consumo orientativo del procesador (W)"),
      fuenteMinW: n("Fuente mínima recomendada para el sistema (W)"),
    },
  },
  motherboard: {
    label: "Motherboard",
    fields: {
      socket: { ...t("Socket"), required: true },
      tipoMemoria: s("Generación de RAM", ["DDR4", "DDR5"], true),
      formatoMemoria: s("Formato de RAM", ["DIMM", "SO-DIMM"], true),
      ranurasMemoria: n("Ranuras de RAM", 1, 8, true),
      memoriaMaxGb: n("RAM máxima (GB)", 1, 2048),
      formatoPlaca: s("Formato de motherboard", formatos),
      eps8: n("Conectores EPS de 8 pines requeridos", 0, 4),
      salidaVideo: b("Tiene salida de video para gráficos integrados"),
      puertosSata: n("Puertos SATA disponibles", 0, 20),
      ranurasNvme: n("Ranuras M.2 NVMe disponibles", 0, 10),
      formatosM2: a("Tamaños M.2 NVMe admitidos", [
        "2230",
        "2242",
        "2260",
        "2280",
        "22110",
      ]),
    },
  },
  memoria: {
    label: "Memoria RAM",
    fields: {
      tipoMemoria: s("Generación de RAM", ["DDR4", "DDR5"], true),
      formatoMemoria: s("Formato", ["DIMM", "SO-DIMM"], true),
      capacidadGb: n("Capacidad del kit (GB)", 1, 2048, true),
      modulos: n("Módulos del kit", 1, 8, true),
      alturaMm: n("Altura de la RAM (mm)"),
    },
  },
  grafica: {
    label: "Placa de video",
    fields: {
      largoMm: n("Largo de la gráfica (mm)", 1, 1000, true),
      slots: n("Ranuras de expansión que ocupa", 1, 5, true),
      consumoW: n("Consumo orientativo (W)"),
      fuenteMinW: n("Fuente de sistema recomendada (W)", 1, 3000, true),
      pcie6: n("Conectores PCIe 6 pines requeridos", 0, 8, true),
      pcie8: n("Conectores PCIe 8 pines requeridos", 0, 8, true),
      gpu16: n("Conectores GPU 16 pines requeridos", 0, 4, true),
    },
  },
  gabinete: {
    label: "Gabinete",
    fields: {
      formatosPlaca: a("Motherboards admitidas", formatos, true),
      gpuMaxMm: n("Largo máximo de gráfica (mm)", 1, 1000, true),
      slots: n("Ranuras de expansión", 1, 12, true),
      coolerMaxMm: n("Altura máxima de cooler (mm)", 1, 500, true),
      formatosFuente: a("Formatos de fuente admitidos", fuentes, true),
      fuenteMaxMm: n("Largo máximo de fuente (mm)", 1, 1000),
      bahias25: n("Bahías de 2,5 pulgadas", 0, 30),
      bahias35: n("Bahías de 3,5 pulgadas", 0, 30),
      radiadorSuperiorMm: n("Radiador máximo superior (mm)", 0, 480),
      radiadoresSuperiores: a("Tamaños de radiador admitidos arriba", [
        "120",
        "140",
        "240",
        "280",
        "360",
        "420",
      ]),
      grosorSuperiorMm: n(
        "Grosor máximo superior, radiador + ventiladores (mm)",
        0,
        200,
      ),
      radiadorFrontalMm: n("Radiador máximo frontal (mm)", 0, 480),
      radiadoresFrontales: a("Tamaños de radiador admitidos al frente", [
        "120",
        "140",
        "240",
        "280",
        "360",
        "420",
      ]),
      grosorFrontalMm: n(
        "Grosor máximo frontal, radiador + ventiladores (mm)",
        0,
        200,
      ),
      gpuConRadiadorFrontalMm: n(
        "Largo máximo GPU con radiador frontal (mm)",
        1,
        1000,
      ),
    },
  },
  fuente: {
    label: "Fuente",
    fields: {
      potenciaW: n("Potencia nominal (W)", 1, 3000, true),
      formatoFuente: s("Formato", fuentes, true),
      largoMm: n("Largo de la fuente (mm)", 1, 1000),
      eps8: n("Conectores EPS 8 pines disponibles", 0, 4, true),
      pcie6: n("Conectores PCIe 6 pines disponibles", 0, 8, true),
      pcie8: n("Conectores PCIe 8 pines disponibles", 0, 8, true),
      gpu16: n("Conectores GPU 16 pines disponibles", 0, 4, true),
    },
  },
  refrigeracion: {
    label: "Refrigeración",
    fields: {
      tecnologia: s("Tipo de refrigeración", ["AIRE", "LIQUIDA"], true),
      sockets: a("Sockets admitidos", null, true),
      alturaMm: n("Altura del cooler de aire (mm)", 1, 500),
      ramMaxMm: n("Altura máxima de RAM bajo el cooler (mm)", 1, 300),
      radiadorMm: s("Tamaño de radiador", [
        "120",
        "140",
        "240",
        "280",
        "360",
        "420",
      ]),
      grosorMm: n("Grosor de radiador + ventiladores (mm)", 1, 200),
    },
  },
  almacenamiento: {
    label: "Almacenamiento",
    fields: {
      conexion: s("Conexión", ["SATA", "NVME"], true),
      formato: s(
        "Formato físico",
        ["2.5", "3.5", "2230", "2242", "2260", "2280", "22110"],
        true,
      ),
      capacidadGb: n("Capacidad (GB)", 1, 100000, true),
    },
  },
};
