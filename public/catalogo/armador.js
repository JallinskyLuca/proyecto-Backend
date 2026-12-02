import { solicitar, solicitarPdf } from "./api.js";
import { guardarPdf } from "./pdf.js";
import { escapar } from "./ui.js";
import { iniciarVistaArmador } from "./armadorVista.js";
import { admitePlataforma } from "./plataformaPc.js";

const dinero = (value) => {
  const m = /^(\d+)\.(\d{2})$/.exec(String(value));
  return m ? `$ ${m[1].replace(/\B(?=(\d{3})+(?!\d))/g, ".")},${m[2]}` : "—";
};
const groups = [
  ["procesadorId", "procesadores", "cpu", "Procesador"],
  ["motherboardId", "motherboards", "mb", "Motherboard"],
  ["memoriaId", "memorias", "ram", "Memoria RAM"],
  ["graficaId", "graficas", "gpu", "Sin placa de video dedicada"],
  [
    "almacenamientoId",
    "almacenamientos",
    "disk",
    "Elegir almacenamiento después",
  ],
  ["refrigeracionId", "refrigeraciones", "cooler", "Elegí un cooler separado"],
  ["fuenteId", "fuentes", "psu", "Elegir fuente después"],
  ["gabineteId", "gabinetes", "case", "Elegir gabinete después"],
];
export function iniciarArmador({
  getSesion = () => ({}),
  agregarAlCarrito = async () => {},
} = {}) {
  const $ = (s) => document.querySelector(s),
    form = $("#builder-form");
  let opciones = null,
    loading = false,
    version = 0,
    controller,
    savedId = null,
    sessionVersion = 0,
    compare = [];
  let cotizacionCarrito = null;
  let pdfController = null, descargandoPdf = false;
  const token = () => getSesion().token;
  const selected = (field) => {
    const group = groups.find((g) => g[0] === field);
    return opciones?.[group[1]].find(
      (p) => p.id === Number(form.elements.namedItem(field).value),
    );
  };
  const message = (text) => {
    $("#builder-save-message").textContent = text;
  };
  const matchesPlatform = (field, product) =>
    admitePlataforma(
      field,
      product,
      form.elements.plataformaMemoria.value,
      opciones,
    );
  const vista = iniciarVistaArmador({
    form,
    getOpciones: () => opciones,
    isLoading: () => loading,
    selected,
    difference,
    matchesPlatform,
    dinero,
    loadSelection: (s) => {
      savedId = null;
      $("#builder-name").value = "";
      $("#builder-save").textContent = "Guardar selección";
      message("");
      loadSelection(s);
    },
  });
  vista.render();
  const clearErrors = () => {
    for (const e of form.querySelectorAll("[data-builder-error]")) {
      e.hidden = true;
      e.textContent = "";
    }
    for (const e of form.querySelectorAll("[aria-invalid]"))
      e.removeAttribute("aria-invalid");
  };
  function fieldError(key, text) {
    const e = form.querySelector(`[data-builder-error="${key}"]`),
      input = form.elements.namedItem(key);
    if (e) {
      e.hidden = false;
      e.textContent = text;
      e.id = "builder-error-" + key;
    }
    if (input) {
      input.setAttribute("aria-invalid", "true");
      if (e) input.setAttribute("aria-describedby", e.id);
    }
  }
  function clearResult() {
    pdfController?.abort();
    $("#builder-pdf-message").textContent = "";
    cotizacionCarrito = null;
    $("#builder-add-cart").hidden = true;
    version++;
    controller?.abort();
    $("#builder-result").hidden = true;
    $("#builder-print-actions").hidden = true;
    $("#builder-instructions").hidden = false;
    $("#builder-submit").disabled = loading || !opciones;
    $("#builder-submit").textContent = "Comprobar mi PC";
    vista.syncValidation();
  }
  function difference(field, p) {
    const f = p.especificaciones,
      cpu = selected("procesadorId")?.especificaciones,
      mb = selected("motherboardId")?.especificaciones,
      c = selected("gabineteId")?.especificaciones;
    if (field === "motherboardId" && cpu && f.socket !== cpu.socket)
      return "Socket diferente";
    if (
      field === "memoriaId" &&
      mb &&
      (f.tipoMemoria !== mb.tipoMemoria ||
        f.formatoMemoria !== mb.formatoMemoria)
    )
      return "RAM diferente a la admitida";
    if (field === "refrigeracionId" && cpu && !f.sockets.includes(cpu.socket))
      return "Socket no admitido";
    if (field === "graficaId" && c && f.largoMm > c.gpuMaxMm)
      return "Supera el largo del gabinete";
    if (
      field === "gabineteId" &&
      mb?.formatoPlaca &&
      !f.formatosPlaca.includes(mb.formatoPlaca)
    )
      return "Formato de motherboard diferente";
    if (
      field === "fuenteId" &&
      c &&
      !c.formatosFuente.includes(f.formatoFuente)
    )
      return "Formato de fuente diferente";
    return "";
  }
  function renderOptions() {
    if (!opciones) return;
    for (const [field, key, id, label] of groups) {
      const select = $("#builder-" + id),
        current = select.value;
      select.innerHTML =
        `<option value="">${label}</option>` +
        opciones[key]
          .map(
            (p) =>
              `<option value="${p.id}">${escapar(p.nombre)} · ${dinero(p.precio)}${difference(field, p) ? " · " + escapar(difference(field, p)) : ""}</option>`,
          )
          .join("");
      select.value = opciones[key].some((p) => String(p.id) === current)
        ? current
        : "";
    }
  }
  function previews() {
    const cpu = selected("procesadorId")?.especificaciones,
      mode = form.elements.refrigeracion;
    const included = mode.querySelector('option[value="incluida"]');
    included.disabled = cpu?.incluyeCooler !== true;
    $("#builder-radiator-position").hidden =
      mode.value !== "separada" ||
      selected("refrigeracionId")?.especificaciones.tecnologia !== "LIQUIDA";
    vista.render();
  }
  function selection() {
    const body = {
      modo: "completo",
      cantidadMemorias: Number(form.elements.cantidadMemorias.value),
      cantidadAlmacenamiento: Number(
        form.elements.cantidadAlmacenamiento.value,
      ),
      refrigeracion: form.elements.refrigeracion.value,
    };
    if (form.elements.plataformaMemoria.value)
      body.plataformaMemoria = form.elements.plataformaMemoria.value;
    for (const [field] of groups) {
      if (field === "refrigeracionId" && body.refrigeracion !== "separada")
        continue;
      const value = form.elements.namedItem(field).value;
      if (value) body[field] = Number(value);
    }
    if (
      !$("#builder-radiator-position").hidden &&
      form.elements.ubicacionRadiador.value
    )
      body.ubicacionRadiador = form.elements.ubicacionRadiador.value;
    if (form.elements.presupuesto.value)
      body.presupuesto = Number(form.elements.presupuesto.value);
    return body;
  }
  function renderQuote(data) {
    cotizacionCarrito = data;
    $("#builder-add-cart").hidden = data.estado === "incompatible";
    $("#builder-instructions").hidden = true;
    const title =
      data.estado === "compatible"
        ? "Las fichas cumplen las reglas verificadas"
        : data.estado === "incompatible"
          ? "Revisá esta combinación"
          : "Faltan datos o componentes";
    const list = (items) =>
      items.length
        ? `<ul>${items.map((e) => `<li>${escapar(e.message)}</li>`).join("")}</ul>`
        : "";
    $("#builder-result").innerHTML =
      `<p class="builder-print-title"><strong>GEB HARDWARE · Cotización orientativa</strong><br>${escapar(new Date(data.consultadoEn).toLocaleString("es-AR"))}</p><div class="builder-verdict ${data.estado === "compatible" ? "is-compatible" : data.estado === "incompatible" ? "has-conflicts" : "is-pending"}"><strong>${title}</strong></div><div class="builder-conflicts">${list(data.errores)}</div><div class="builder-pending">${list(data.pendientes ?? [])}</div><ul class="builder-lines">${data.componentes.map((p) => `<li><div><strong>${escapar(p.nombre)}</strong><small>${p.incluido ? "Incluido con el CPU · sin costo extra" : p.cantidad + " × " + dinero(p.precioUnitario)}</small></div><span>${dinero(p.subtotal)}</span></li>`).join("")}</ul><div class="builder-total"><span>Total de componentes</span><strong>${dinero(data.total)}</strong></div><p class="builder-stock-result ${data.disponible ? "has-stock" : ""}">${data.disponible ? "Hay stock para esta selección." : "Hay faltantes de stock en esta selección."}</p>${data.presupuesto ? `<p class="builder-budget ${data.presupuesto.superado ? "over-budget" : ""}">${data.presupuesto.superado ? "Superás tu presupuesto por " + dinero(data.presupuesto.excedente) : "Te quedan " + dinero(data.presupuesto.sobrante) + " de presupuesto."}</p>` : ""}${data.potenciaOrientativaW !== null ? `<p class="small">Consumo orientativo: ${data.potenciaOrientativaW} W (CPU + GPU + margen fijo de 50 W para otros componentes).</p>` : ""}${data.fuenteMinimaRecomendadaW !== null ? `<p class="small">Fuente de sistema recomendada según fichas: ${data.fuenteMinimaRecomendadaW} W.</p>` : ""}<div class="builder-warnings">${list(data.advertencias)}</div><p class="builder-price-note">Precios actuales en ARS. No reserva stock ni confirma una compra.</p>`;
    $("#builder-result").hidden = false;
    $("#builder-print-actions").hidden = false;
    vista.review();
  }
  async function cargar() {
    if (loading) return;
    loading = true;
    vista.render();
    clearResult();
    clearErrors();
    $("#builder-load-error").hidden = true;
    $("#builder-refresh").disabled = true;
    for (const [, , id] of groups) $("#builder-" + id).disabled = true;
    try {
      opciones = (await solicitar("/configuraciones/opciones")).data;
      $(".pc-examples").hidden = !opciones.procesadores.length;
      renderOptions();
      previews();
    } catch {
      opciones = null;
      $("#builder-load-error").textContent =
        "No pudimos cargar los componentes. Usá Actualizar opciones para reintentar.";
      $("#builder-load-error").hidden = false;
    } finally {
      loading = false;
      $("#builder-refresh").disabled = false;
      for (const [, key, id] of groups)
        $("#builder-" + id).disabled = !opciones?.[key]?.length;
      $("#builder-submit").disabled = !opciones;
      vista.render();
    }
  }
  async function validate() {
    clearErrors();
    const body = selection();
    if (!body.plataformaMemoria) {
      $("#pc-platform-feedback").textContent =
        "Elegí DDR4 o DDR5 para comprobar tu PC.";
      $('input[name="pc-platform"]').focus();
      return null;
    }
    for (const key of ["procesadorId", "motherboardId", "memoriaId"])
      if (!body[key]) fieldError(key, "Elegí este componente para continuar.");
    if (form.querySelector("[aria-invalid]")) {
      const field = form.querySelector("[aria-invalid]").name;
      vista.showField(field, "Elegí este componente para comprobar tu PC.");
      return null;
    }
    clearResult();
    const request = ++version;
    controller = new AbortController();
    $("#builder-submit").disabled = true;
    $("#builder-submit").textContent = "Comprobando…";
    vista.render();
    try {
      const { data } = await solicitar("/configuraciones/validar", {
        method: "POST",
        body,
        signal: controller.signal,
      });
      if (request !== version) return null;
      renderQuote(data);
      return data;
    } catch (error) {
      if (request !== version) return null;
      for (const d of error.details ?? []) fieldError(d.field, d.message);
      $("#builder-result").innerHTML =
        `<div class="form-alert" role="alert"><p>${escapar(error.message)}</p>${error.details?.length ? `<ul>${error.details.map((d) => `<li>${escapar(d.message)}</li>`).join("")}</ul>` : ""}</div>`;
      $("#builder-result").hidden = false;
      vista.review();
      return null;
    } finally {
      if (request === version) {
        $("#builder-submit").disabled = false;
        $("#builder-submit").textContent = "Comprobar mi PC";
        vista.render();
      }
    }
  }
  function loadSelection(s) {
    $("#pc-platform-feedback").textContent = "";
    renderOptions();
    for (const [field] of groups)
      form.elements.namedItem(field).value = s[field] ?? "";
    form.elements.cantidadMemorias.value = s.cantidadMemorias ?? 1;
    form.elements.cantidadAlmacenamiento.value = s.cantidadAlmacenamiento ?? 1;
    form.elements.refrigeracion.value = s.refrigeracion ?? "pendiente";
    form.elements.ubicacionRadiador.value = s.ubicacionRadiador ?? "";
    form.elements.presupuesto.value = s.presupuesto ?? "";
    form.elements.plataformaMemoria.value =
      s.plataformaMemoria ??
      selected("motherboardId")?.especificaciones.tipoMemoria ??
      selected("memoriaId")?.especificaciones.tipoMemoria ??
      "";
    clearResult();
    renderOptions();
    previews();
    vista.review();
  }
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    validate();
  });
  form.addEventListener("input", () => {
    clearResult();
    clearErrors();
  });
  form.addEventListener("change", (event) => {
    if (event.target.name === "plataformaMemoria") {
      const removed = [];
      for (const field of ["procesadorId", "motherboardId", "memoriaId"]) {
        const product = selected(field);
        if (product && !matchesPlatform(field, product)) {
          removed.push(product.nombre);
          form.elements.namedItem(field).value = "";
        }
      }
      if (
        !selected("procesadorId") &&
        form.elements.refrigeracion.value === "incluida"
      )
        form.elements.refrigeracion.value = "pendiente";
      $("#pc-platform-feedback").textContent = removed.length
        ? `Se quitaron ${removed.length} piezas de otra plataforma. El resto de tu selección se conserva.`
        : "";
    }
    if (event.target.name === "procesadorId") {
      const cpu = selected("procesadorId")?.especificaciones;
      if (
        cpu?.incluyeCooler === true &&
        form.elements.refrigeracion.value !== "separada"
      )
        form.elements.refrigeracion.value = "incluida";
      else if (form.elements.refrigeracion.value === "incluida")
        form.elements.refrigeracion.value = "pendiente";
    }
    clearResult();
    clearErrors();
    renderOptions();
    previews();
  });
  $("#builder-compatible-only").addEventListener("change", () => {
    renderOptions();
    previews();
  });
  $("#builder-refresh").addEventListener("click", cargar);
  for (const button of document.querySelectorAll("[data-builder-preset]"))
    button.addEventListener("click", async () => {
      if (!opciones) await cargar();
      if (!opciones) return;
      const bySku = (key, sku) =>
        opciones[key].find((p) => p.sku === "GEB-PC-" + sku)?.id;
      const preset = button.dataset.builderPreset,
        office = preset === "oficina";
      const s = {
        procesadorId: bySku("procesadores", office ? "CPU-BOX" : "CPU-TRAY"),
        motherboardId: bySku("motherboards", "MB"),
        memoriaId: bySku("memorias", "RAM"),
        fuenteId: bySku("fuentes", "PSU"),
        gabineteId: bySku("gabinetes", "CASE"),
        almacenamientoId: bySku("almacenamientos", "NVME"),
        refrigeracion: office ? "incluida" : "separada",
      };
      const plataforma = form.elements.plataformaMemoria.value;
      if (!office) {
        s.graficaId = bySku("graficas", "GPU");
        s.refrigeracionId = bySku(
          "refrigeraciones",
          preset === "liquida" ? "AIO" : "AIR",
        );
        if (preset === "liquida") s.ubicacionRadiador = "superior";
      }
      if (
        Object.values(s).some((v) => v === undefined) ||
        (plataforma &&
          opciones.motherboards.find((p) => p.id === s.motherboardId)
            ?.especificaciones.tipoMemoria !== plataforma)
      ) {
        // Si se reemplazaron los ejemplos, usamos fichas del catálogo actual.
        const pick = (key, match = () => true) =>
          opciones[key]
            .filter(match)
            .sort((a, b) => Number(a.precio) - Number(b.precio))[0];
        const supportsRam = (mb) =>
          opciones.memorias.some(
            (p) =>
              p.especificaciones.tipoMemoria ===
                mb.especificaciones.tipoMemoria &&
              p.especificaciones.formatoMemoria ===
                mb.especificaciones.formatoMemoria,
          );
        const platformAvailable = (cpu) =>
          opciones.motherboards.some(
            (p) =>
              (!plataforma || p.especificaciones.tipoMemoria === plataforma) &&
              p.especificaciones.socket === cpu.especificaciones.socket &&
              supportsRam(p),
          );
        const coolingAvailable = (cpu) =>
          opciones.refrigeraciones.some(
            (p) =>
              p.especificaciones.tecnologia ===
                (preset === "liquida" ? "LIQUIDA" : "AIRE") &&
              p.especificaciones.sockets.includes(cpu.especificaciones.socket),
          );
        const eligible = (p) =>
          platformAvailable(p) &&
          (office
            ? p.especificaciones.incluyeCooler === true &&
              p.especificaciones.graficaIntegrada === true
            : coolingAvailable(p));
        const cpu =
          (!office &&
            pick(
              "procesadores",
              (p) => eligible(p) && p.especificaciones.incluyeCooler === false,
            )) ||
          pick("procesadores", eligible);
        const mb =
          cpu &&
          pick(
            "motherboards",
            (p) =>
              (!plataforma || p.especificaciones.tipoMemoria === plataforma) &&
              p.especificaciones.socket === cpu.especificaciones.socket &&
              supportsRam(p),
          );
        const ram =
          mb &&
          pick(
            "memorias",
            (p) =>
              p.especificaciones.tipoMemoria ===
                mb.especificaciones.tipoMemoria &&
              p.especificaciones.formatoMemoria ===
                mb.especificaciones.formatoMemoria,
          );
        if (!cpu || !mb || !ram) {
          message(
            "No hay fichas suficientes para preparar este punto de partida. Podés elegir las piezas paso a paso.",
          );
          vista.showField(
            "procesadorId",
            "No hay fichas suficientes para este punto de partida. Elegí las piezas manualmente o probá otra plataforma.",
          );
          return;
        }
        const gpu = office ? null : pick("graficas");
        const cooler = office
          ? null
          : pick(
              "refrigeraciones",
              (p) =>
                p.especificaciones.tecnologia ===
                  (preset === "liquida" ? "LIQUIDA" : "AIRE") &&
                p.especificaciones.sockets.includes(
                  cpu.especificaciones.socket,
                ),
            );
        const pcCase = pick(
          "gabinetes",
          (p) =>
            p.especificaciones.formatosPlaca.includes(
              mb.especificaciones.formatoPlaca,
            ) &&
            (!gpu ||
              p.especificaciones.gpuMaxMm >= gpu.especificaciones.largoMm),
        );
        const psu = pick(
          "fuentes",
          (p) =>
            p.especificaciones.potenciaW >=
              Math.max(
                cpu.especificaciones.fuenteMinW ?? 0,
                gpu?.especificaciones.fuenteMinW ?? 0,
                (cpu.especificaciones.consumoW ?? 0) +
                  (gpu?.especificaciones.consumoW ?? 0) +
                  50,
              ) &&
            (!pcCase ||
              pcCase.especificaciones.formatosFuente.includes(
                p.especificaciones.formatoFuente,
              )),
        );
        for (const key of Object.keys(s)) delete s[key];
        Object.assign(s, {
          procesadorId: cpu.id,
          motherboardId: mb.id,
          memoriaId: ram.id,
          refrigeracion: office
            ? "incluida"
            : cooler
              ? "separada"
              : "pendiente",
        });
        for (const [field, product] of [
          ["graficaId", gpu],
          ["refrigeracionId", cooler],
          ["gabineteId", pcCase],
          ["fuenteId", psu],
          ["almacenamientoId", pick("almacenamientos")],
        ])
          if (product) s[field] = product.id;
        if (cooler?.especificaciones.tecnologia === "LIQUIDA")
          s.ubicacionRadiador = "superior";
      }
      savedId = null;
      $("#builder-save").textContent = "Guardar selección";
      $("#builder-name").value = office
        ? "PC de uso diario"
        : "PC con gráfica dedicada";
      loadSelection(s);
      await validate();
    });
  async function loadSaved() {
    const request = ++sessionVersion,
      currentToken = token();
    compare = [];
    $("#builder-compare").hidden = true;
    savedId = null;
    $("#builder-save").textContent = "Guardar selección";
    message("");
    $("#builder-save-controls").hidden = !currentToken;
    $("#builder-save-hint").hidden = Boolean(currentToken);
    $("#builder-saved-list").innerHTML = "";
    if (!currentToken) return;
    try {
      const { data } = await solicitar("/configuraciones/mias", {
        token: currentToken,
      });
      if (request !== sessionVersion || currentToken !== token()) return;
      $("#builder-saved-list").innerHTML = data.length
        ? data
            .map(
              (r) =>
                `<article class="saved-build"><div><strong>${escapar(r.nombre)}</strong><small>Referencia guardada: ${dinero(r.cotizacion.total)}</small></div><div class="saved-build-actions"><button type="button" class="row-button" data-saved-load="${r.id}">Cargar</button><button type="button" class="row-button" data-saved-copy="${r.id}">Duplicar</button><button type="button" class="row-button" data-saved-compare="${r.id}">Comparar</button><button type="button" class="row-button delete" data-saved-delete="${r.id}">Eliminar</button></div></article>`,
            )
            .join("")
        : '<p class="muted">Todavía no guardaste configuraciones.</p>';
    } catch (e) {
      if (request === sessionVersion) message(e.message);
    }
  }
  $("#builder-save-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const currentToken = token();
    if (!currentToken) return;
    const data = await validate();
    if (!data || currentToken !== token()) return;
    const name = $("#builder-name").value.trim();
    if (!name) {
      message("Escribí un nombre para la configuración.");
      return;
    }
    const button = $("#builder-save");
    button.disabled = true;
    const id = savedId;
    try {
      const { data: guardado } = await solicitar(
        "/configuraciones/mias" + (id ? "/" + id : ""),
        {
          method: id ? "PUT" : "POST",
          token: currentToken,
          body: { nombre: name, seleccion: data.seleccion },
        },
      );
      if (currentToken !== token()) return;
      await loadSaved();
      if (currentToken !== token()) return;
      savedId = guardado.id;
      $("#builder-save").textContent = "Actualizar configuración";
      message("Configuración guardada con su cotización de referencia.");
    } catch (e) {
      if (currentToken === token()) message(e.message);
    } finally {
      button.disabled = false;
    }
  });
  $("#builder-save-new").addEventListener("click", () => {
    savedId = null;
    $("#builder-save").textContent = "Guardar selección";
    $("#builder-name").value = "";
    message("La próxima vez se guardará como una configuración nueva.");
    $("#builder-name").focus();
  });
  $("#builder-saved-list").addEventListener("click", async (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    const key = Object.keys(button.dataset)[0],
      id = Number(button.dataset[key]),
      currentToken = token();
    if (!currentToken) return;
    button.disabled = true;
    try {
      if (key === "savedDelete") {
        if (!window.confirm("¿Eliminar esta configuración guardada?")) return;
        await solicitar("/configuraciones/mias/" + id, {
          method: "DELETE",
          token: currentToken,
        });
        if (currentToken === token()) await loadSaved();
        return;
      }
      const { data } = await solicitar("/configuraciones/mias/" + id, {
        token: currentToken,
      });
      if (currentToken !== token()) return;
      if (key === "savedCompare") {
        compare = compare.filter((r) => r.id !== id);
        compare.push(data);
        compare = compare.slice(-2);
        $("#builder-compare").innerHTML =
          `<h3>Comparación de configuraciones</h3><p class="small muted">Seleccioná Comparar en otra configuración para verlas juntas. Los precios actuales se consultan al seleccionar cada una.</p><div class="admin-table-wrap"><table><thead><tr><th>Dato</th>${compare.map((r) => `<th>${escapar(r.nombre)}</th>`).join("")}</tr></thead><tbody><tr><th>Total guardado</th>${compare.map((r) => `<td>${dinero(r.cotizacion.total)}</td>`).join("")}</tr><tr><th>Total consultado ahora</th>${compare.map((r) => `<td>${r.actual ? dinero(r.actual.total) : escapar(r.aviso)}</td>`).join("")}</tr><tr><th>Estado actual</th>${compare.map((r) => `<td>${escapar(r.actual?.estado ?? "Sin datos actuales")}</td>`).join("")}</tr>${groups.map(([, , , label], i) => `<tr><th>${escapar(label)}</th>${compare.map((r) => `<td>${escapar((r.actual ?? r.cotizacion).componentes.find((p) => p.tipo === ["procesador", "motherboard", "memoria", "grafica", "almacenamiento", "refrigeracion", "fuente", "gabinete"][i])?.nombre ?? (i === 5 ? ((r.actual ?? r.cotizacion).refrigeracion?.nombre ?? "Pendiente") : "Sin seleccionar"))}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
        $("#builder-compare").hidden = false;
      } else {
        if (!opciones) await cargar();
        if (currentToken !== token()) return;
        savedId = key === "savedCopy" ? null : data.id;
        $("#builder-save").textContent = savedId
          ? "Actualizar configuración"
          : "Guardar selección";
        $("#builder-name").value =
          key === "savedCopy"
            ? Array.from(data.nombre).slice(0, 72).join("") + " (copia)"
            : data.nombre;
        loadSelection(data.seleccion);
        if (data.actual) renderQuote(data.actual);
        message(
          data.aviso ??
            (data.cambioPrecio
              ? "El precio cambió desde que guardaste la configuración."
              : "Configuración recuperada; revisá precios y disponibilidad actuales."),
        );
      }
    } catch (e) {
      if (currentToken === token()) message(e.message);
    } finally {
      button.disabled = false;
    }
  });
  $("#builder-print").addEventListener("click", () => {
    document.body.classList.add("printing-build");
    window.print();
  });
  $("#builder-pdf").addEventListener("click", async () => {
    if (!cotizacionCarrito || descargandoPdf) return;
    const button = $("#builder-pdf"), generation = version;
    pdfController = new AbortController();
    const signal = pdfController.signal;
    descargandoPdf = true; button.disabled = true;
    button.textContent = "Preparando PDF…";
    $("#builder-pdf-message").textContent = "Consultando precios y preparando tu cotización…";
    try {
      const file = await solicitarPdf("/configuraciones/pdf", { method: "POST", body: selection(), signal });
      if (generation !== version || signal.aborted) return;
      guardarPdf(file);
      $("#builder-pdf-message").textContent = "Cotización lista. Revisá las descargas de tu navegador.";
    } catch (err) {
      if (generation === version && !signal.aborted) $("#builder-pdf-message").textContent = err.message;
    } finally {
      descargandoPdf = false; button.disabled = false;
      button.textContent = "Descargar cotización PDF";
    }
  });
  $("#builder-add-cart").addEventListener("click", async () => {
    const quote = cotizacionCarrito;
    if (!quote) return;
    const button = $("#builder-add-cart");
    button.disabled = true;
    try {
      await agregarAlCarrito(quote);
    } finally {
      button.disabled = false;
    }
  });
  window.addEventListener("afterprint", () =>
    document.body.classList.remove("printing-build"),
  );
  document.addEventListener("geb:sesion", loadSaved);
  return {
    abrir: async () => {
      if (!opciones) await cargar();
      await loadSaved();
    },
  };
}
