// Reglas físicas y de conexiones. Lo desconocido queda pendiente; nunca se interpreta como cero.
export function comprobarPc(p, seleccion, errores, pendientes) {
  const error = (codigo, campo, message) =>
    errores.push({ codigo, campo, message });
  const falta = (codigo, campo, message) =>
    pendientes.push({ codigo, campo, message });
  const comparar = (
    a,
    ka,
    b,
    kb,
    campo,
    message,
    codigo = "ESPACIO_INSUFICIENTE",
  ) => {
    if (!a || !b) return;
    if (a[ka] === undefined || b[kb] === undefined)
      falta("DATO_FALTANTE", campo, "Faltan datos para comprobar: " + message);
    else if (a[ka] > b[kb]) error(codigo, campo, message);
  };
  const {
    procesador: cpu,
    motherboard: mb,
    memoria: ram,
    grafica: gpu,
    gabinete: c,
    fuente: psu,
    refrigeracion: cooler,
    almacenamiento: disk,
  } = p;
  if (seleccion.modo !== "completo")
    return {
      refrigeracion: null,
      potenciaOrientativaW: null,
      fuenteMinimaRecomendadaW: null,
    };
  for (const [tipo, campo] of [
    ["gabinete", "gabineteId"],
    ["fuente", "fuenteId"],
    ["almacenamiento", "almacenamientoId"],
  ])
    if (!p[tipo])
      falta("COMPONENTE_PENDIENTE", campo, "Falta elegir " + tipo + ".");
  if (c && mb) {
    if (mb.formatoPlaca === undefined)
      falta(
        "FORMATO_DESCONOCIDO",
        "motherboardId",
        "Falta el formato de la motherboard.",
      );
    else if (!c.formatosPlaca.includes(mb.formatoPlaca))
      error(
        "PLACA_NO_ENTRA",
        "gabineteId",
        "El gabinete no admite el formato " + mb.formatoPlaca + ".",
      );
  }
  if (gpu) {
    comparar(
      gpu,
      "largoMm",
      c,
      "gpuMaxMm",
      "graficaId",
      "La gráfica supera el largo disponible del gabinete.",
    );
    comparar(
      gpu,
      "slots",
      c,
      "slots",
      "graficaId",
      "La gráfica ocupa más ranuras de las disponibles.",
    );
  } else if (cpu) {
    if (cpu.graficaIntegrada === false)
      error(
        "GRAFICA_NECESARIA",
        "graficaId",
        "Este procesador no tiene gráficos integrados; elegí una placa de video.",
      );
    else if (cpu.graficaIntegrada === undefined)
      falta(
        "GRAFICOS_DESCONOCIDOS",
        "graficaId",
        "Falta confirmar si el procesador tiene gráficos integrados.",
      );
    else if (mb?.salidaVideo === false)
      error(
        "SALIDA_VIDEO_FALTANTE",
        "motherboardId",
        "La motherboard no ofrece salida para los gráficos integrados.",
      );
    else if (mb?.salidaVideo === undefined)
      falta(
        "SALIDA_VIDEO_DESCONOCIDA",
        "motherboardId",
        "Falta confirmar la salida de video de la motherboard.",
      );
  }
  if (c && psu) {
    if (!c.formatosFuente.includes(psu.formatoFuente))
      error(
        "FORMATO_FUENTE",
        "fuenteId",
        "El gabinete no admite el formato de la fuente.",
      );
    comparar(
      psu,
      "largoMm",
      c,
      "fuenteMaxMm",
      "fuenteId",
      "La fuente supera el espacio del gabinete.",
    );
  }
  let refrigeracion = null;
  if (seleccion.refrigeracion === "incluida") {
    if (cpu?.incluyeCooler === false)
      error(
        "COOLER_NO_INCLUIDO",
        "refrigeracion",
        "Esta presentación del procesador no incluye cooler. Elegí uno separado.",
      );
    else if (cpu?.incluyeCooler !== true)
      falta(
        "COOLER_INCLUIDO_DESCONOCIDO",
        "refrigeracion",
        "Falta confirmar que esta presentación incluye cooler.",
      );
    else {
      refrigeracion = {
        origen: "incluido",
        nombre: cpu.coolerIncluidoNombre ?? "Cooler incluido con el procesador",
        precio: "0.00",
      };
      comparar(
        cpu,
        "coolerIncluidoAlturaMm",
        c,
        "coolerMaxMm",
        "refrigeracion",
        "El cooler incluido supera la altura admitida por el gabinete.",
      );
    }
  } else if (seleccion.refrigeracion === "pendiente")
    falta(
      "REFRIGERACION_PENDIENTE",
      "refrigeracion",
      "Elegí un cooler separado o confirmá que vas a usar el incluido.",
    );
  else if (cooler) {
    refrigeracion = {
      origen: "separado",
      nombre: "Refrigeración seleccionada",
    };
    if (cpu && !cooler.sockets.includes(cpu.socket))
      error(
        "SOCKET_COOLER",
        "refrigeracionId",
        "El cooler no admite el socket del procesador.",
      );
    if (cooler.tecnologia === "AIRE") {
      comparar(
        cooler,
        "alturaMm",
        c,
        "coolerMaxMm",
        "refrigeracionId",
        "El cooler de aire supera la altura del gabinete.",
      );
      if (cooler.ramMaxMm !== undefined)
        comparar(
          ram,
          "alturaMm",
          cooler,
          "ramMaxMm",
          "memoriaId",
          "La RAM supera la altura libre debajo del cooler.",
        );
      else
        falta(
          "ESPACIO_RAM_NO_VERIFICADO",
          "refrigeracionId",
          "Falta verificar la separación del cooler respecto de RAM y motherboard.",
        );
    } else if (c) {
      const pos = seleccion.ubicacionRadiador;
      if (!pos)
        falta(
          "POSICION_RADIADOR",
          "ubicacionRadiador",
          "Elegí la posición del radiador.",
        );
      else {
        const size =
            pos === "superior" ? "radiadorSuperiorMm" : "radiadorFrontalMm",
          thick = pos === "superior" ? "grosorSuperiorMm" : "grosorFrontalMm";
        const tamanos =
          pos === "superior" ? c.radiadoresSuperiores : c.radiadoresFrontales;
        if (!tamanos)
          falta(
            "TAMANOS_RADIADOR_DESCONOCIDOS",
            "gabineteId",
            "Falta la lista de tamaños de radiador admitidos en esa posición.",
          );
        else if (!tamanos.includes(cooler.radiadorMm))
          error(
            "TAMANO_RADIADOR",
            "gabineteId",
            "Ese tamaño de radiador no está admitido en la posición elegida.",
          );
        if (c[size] === undefined || c[thick] === undefined)
          falta(
            "RADIADOR_DESCONOCIDO",
            "gabineteId",
            "Faltan medidas para verificar el radiador en esa posición.",
          );
        else if (cooler.grosorMm === undefined)
          falta(
            "GROSOR_RADIADOR_DESCONOCIDO",
            "refrigeracionId",
            "Falta el grosor del radiador y sus ventiladores.",
          );
        else if (
          Number(cooler.radiadorMm) > c[size] ||
          cooler.grosorMm > c[thick]
        )
          error(
            "RADIADOR_NO_ENTRA",
            "gabineteId",
            "El radiador y sus ventiladores superan el espacio disponible.",
          );
        if (pos === "frontal" && gpu)
          comparar(
            gpu,
            "largoMm",
            c,
            "gpuConRadiadorFrontalMm",
            "graficaId",
            "La gráfica no entra con el radiador frontal montado.",
          );
      }
    }
  }
  let potenciaOrientativaW = null,
    fuenteMinimaRecomendadaW = null;
  if (cpu?.consumoW !== undefined && (!gpu || gpu.consumoW !== undefined))
    potenciaOrientativaW = cpu.consumoW + (gpu?.consumoW ?? 0) + 50;
  const recomendaciones = [cpu?.fuenteMinW, gpu?.fuenteMinW].filter(
    (x) => x !== undefined,
  );
  if (recomendaciones.length)
    fuenteMinimaRecomendadaW = Math.max(...recomendaciones);
  if (psu) {
    if (potenciaOrientativaW === null)
      falta(
        "CONSUMO_DESCONOCIDO",
        "fuenteId",
        "Faltan consumos del procesador o de la gráfica para contrastar la potencia orientativa.",
      );
    if (fuenteMinimaRecomendadaW === null)
      falta(
        "POTENCIA_SIN_REFERENCIA",
        "fuenteId",
        "Falta una recomendación de potencia del sistema en las fichas.",
      );
    else if (psu.potenciaW < fuenteMinimaRecomendadaW)
      error(
        "FUENTE_INSUFICIENTE",
        "fuenteId",
        "La fuente queda por debajo de la recomendación de " +
          fuenteMinimaRecomendadaW +
          " W.",
      );
    if (potenciaOrientativaW !== null && psu.potenciaW < potenciaOrientativaW)
      error(
        "POTENCIA_ESTIMADA_SUPERADA",
        "fuenteId",
        "La estimación orientativa de consumo supera la potencia nominal.",
      );
    comparar(
      mb,
      "eps8",
      psu,
      "eps8",
      "fuenteId",
      "Faltan conectores EPS para la motherboard.",
      "CONECTORES_EPS",
    );
    for (const key of ["pcie6", "pcie8", "gpu16"])
      comparar(
        gpu,
        key,
        psu,
        key,
        "fuenteId",
        "Faltan conectores " + key + " para la gráfica.",
        "CONECTORES_GPU",
      );
  }
  if (disk && mb) {
    const qty = seleccion.cantidadAlmacenamiento;
    if (disk.conexion === "NVME") {
      if (mb.ranurasNvme !== undefined && qty > mb.ranurasNvme)
        error(
          "RANURAS_NVME",
          "almacenamientoId",
          "No hay suficientes ranuras NVMe.",
        );
      if (mb.ranurasNvme === undefined || !mb.formatosM2)
        falta(
          "NVME_DESCONOCIDO",
          "almacenamientoId",
          "Faltan ranuras o formatos M.2 NVMe en la ficha de motherboard.",
        );
      else {
        if (!mb.formatosM2.includes(disk.formato))
          error(
            "FORMATO_M2",
            "almacenamientoId",
            "La motherboard no admite el tamaño M.2 elegido.",
          );
      }
    } else {
      if (mb.puertosSata === undefined)
        falta(
          "SATA_DESCONOCIDO",
          "almacenamientoId",
          "Falta la cantidad de puertos SATA.",
        );
      else if (qty > mb.puertosSata)
        error(
          "PUERTOS_SATA",
          "almacenamientoId",
          "No hay suficientes puertos SATA.",
        );
      if (c) {
        const key = disk.formato === "2.5" ? "bahias25" : "bahias35";
        if (c[key] === undefined)
          falta(
            "BAHIAS_DESCONOCIDAS",
            "gabineteId",
            "Falta verificar las bahías de almacenamiento.",
          );
        else if (qty > c[key])
          error(
            "BAHIAS_INSUFICIENTES",
            "gabineteId",
            "No hay suficientes bahías para estas unidades.",
          );
      }
    }
  }
  return { refrigeracion, potenciaOrientativaW, fuenteMinimaRecomendadaW };
}
