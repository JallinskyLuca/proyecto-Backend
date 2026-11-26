import { solicitar } from "./api.js";
import { escapar, saldoStock } from "./ui.js";

export function iniciarGestion(c) {
  const {
    state,
    $,
    toast,
    openDialog,
    closeDialog,
    clearFormErrors,
    fieldError,
    showError,
    logout,
    loadCatalog,
    loadCategories,
  } = c;
  let categoryId = null,
    stockId = null,
    stockPage = 1,
    stockRequest = 0;
  $("#include-inactive").addEventListener("change", (event) => {
    state.incluirInactivos = event.target.checked;
    state.pagina = 1;
    loadCatalog();
  });
  $("#logout-button").addEventListener("click", async () => {
    const button = $("#logout-button");
    button.disabled = true;
    $("#account-error").hidden = true;
    try {
      await solicitar("/auth/logout", { method: "POST", token: state.token });
      logout("Cerraste tu sesión en el servidor.");
    } catch (error) {
      if (error.status === 401) logout("La sesión ya estaba cerrada.");
      else {
        $("#account-error").textContent =
          "No pudimos cerrar la sesión en el servidor. Comprobá tu conexión y volvé a intentar.";
        $("#account-error").hidden = false;
      }
    } finally {
      button.disabled = false;
    }
  });
  $("#password-button").addEventListener("click", () => {
    closeDialog("account-dialog");
    $("#password-form").reset();
    clearFormErrors($("#password-form"));
    openDialog("password-dialog");
    $("#password-current").focus();
  });
  $("#password-dialog").addEventListener("close", () =>
    $("#password-form").reset(),
  );
  $("#password-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    clearFormErrors(form);
    const passwordActual = form.elements.passwordActual.value,
      passwordNueva = form.elements.passwordNueva.value;
    if (!passwordActual.trim())
      fieldError(form, "passwordActual", "Ingresá tu contraseña actual.");
    if (
      Array.from(passwordNueva).length < 8 ||
      !passwordNueva.trim() ||
      new TextEncoder().encode(passwordNueva).length > 72
    )
      fieldError(
        form,
        "passwordNueva",
        "Usá al menos ocho caracteres y hasta 72 bytes.",
      );
    else if (passwordNueva === passwordActual)
      fieldError(form, "passwordNueva", "Elegí una contraseña diferente.");
    if (form.elements.confirmacion.value !== passwordNueva)
      fieldError(
        form,
        "confirmacion",
        "Las contraseñas nuevas deben coincidir.",
      );
    if (form.querySelector("[aria-invalid]"))
      return form.querySelector("[aria-invalid]").focus();
    const button = $("#password-submit");
    button.disabled = true;
    button.textContent = "Guardando…";
    try {
      await solicitar("/auth/password", {
        method: "POST",
        token: state.token,
        body: { passwordActual, passwordNueva },
      });
      form.reset();
      logout(
        "Contraseña actualizada. Ingresá nuevamente; todas las sesiones se cerraron.",
      );
    } catch (error) {
      showError(form, error, "#password-error");
    } finally {
      button.disabled = false;
      button.textContent = "Guardar contraseña";
    }
  });

  function resetCategory() {
    categoryId = null;
    $("#category-form").reset();
    clearFormErrors($("#category-form"));
    $("#category-submit").textContent = "Agregar categoría";
    $("#cancel-category-edit").hidden = true;
  }
  function renderCategories() {
    $("#categories-list").innerHTML = state.categorias.length
      ? state.categorias
          .map(
            (x) =>
              `<div class="management-item"><div><strong>${escapar(x.nombre)}</strong><small>${Number(x.cantidad)} productos activos · Categoría #${Number(x.id)}</small></div><button class="row-button" type="button" data-category-edit="${Number(x.id)}" aria-label="Renombrar ${escapar(x.nombre)}">Renombrar</button></div>`,
          )
          .join("")
      : '<p class="muted">Agregá la primera categoría para organizar los productos.</p>';
  }
  $("#manage-categories").addEventListener("click", async () => {
    resetCategory();
    openDialog("categories-dialog");
    $("#categories-list").textContent = "Cargando categorías…";
    await loadCategories();
    renderCategories();
    $("#category-name").focus();
  });
  $("#cancel-category-edit").addEventListener("click", resetCategory);
  $("#categories-list").addEventListener("click", (event) => {
    const button = event.target.closest("[data-category-edit]");
    if (!button) return;
    const category = state.categorias.find(
      (x) => x.id === Number(button.dataset.categoryEdit),
    );
    if (!category) return;
    categoryId = category.id;
    clearFormErrors($("#category-form"));
    $("#category-name").value = category.nombre;
    $("#category-submit").textContent = "Guardar nombre";
    $("#cancel-category-edit").hidden = false;
    $("#category-name").focus();
  });
  $("#category-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    clearFormErrors(form);
    const nombre = form.elements.nombre.value.trim();
    if (!nombre) {
      fieldError(form, "nombre", "Escribí el nombre de la categoría.");
      return form.elements.nombre.focus();
    }
    const button = $("#category-submit"),
      id = categoryId;
    button.disabled = true;
    try {
      const { data } = await solicitar(
        id ? `/categorias/${id}` : "/categorias",
        { method: id ? "PUT" : "POST", token: state.token, body: { nombre } },
      );
      const previous = state.categorias.find((x) => x.id === id);
      if (previous && state.categoria === previous.valor)
        state.categoria = data.valor;
      resetCategory();
      await Promise.all([loadCategories(), loadCatalog()]);
      renderCategories();
      toast(
        id
          ? "Categoría actualizada en todos sus productos."
          : "Categoría agregada.",
      );
    } catch (error) {
      showError(form, error, "#category-error");
    } finally {
      button.disabled = false;
    }
  });

  async function stockLoad() {
    const request = ++stockRequest,
      id = stockId;
    $("#stock-history").setAttribute("aria-busy", "true");
    $("#stock-pages").inert = true;
    try {
      const [product, history] = await Promise.all([
        solicitar(`/productos/${id}`, { token: state.token }),
        solicitar(
          `/productos/${id}/movimientos?pagina=${stockPage}&limite=10`,
          { token: state.token },
        ),
      ]);
      if (request !== stockRequest) return;
      const p = product.data;
      $("#stock-product").textContent = p.nombre;
      $("#stock-balance").textContent = `Stock actual: ${saldoStock(p.stock)}`;
      $("#stock-inactive").hidden = p.activo;
      $("#stock-fields").disabled = !p.activo;
      const date = (iso) =>
        new Intl.DateTimeFormat("es-AR", {
          dateStyle: "short",
          timeStyle: "short",
        }).format(new Date(iso));
      $("#stock-history").innerHTML = history.data.length
        ? `<div class="admin-table-wrap"><table class="movement-table"><thead><tr><th>Fecha y responsable</th><th>Movimiento</th><th>Motivo</th><th>Saldo</th></tr></thead><tbody>${history.data.map((m) => `<tr><td>${escapar(date(m.creadoEn))}<small>${m.usuarioId === null ? "Cuenta eliminada" : "Cuenta #" + Number(m.usuarioId)}</small></td><td class="${m.tipo === "entrada" ? "movement-in" : "movement-out"}">${m.tipo === "entrada" ? "+" : "−"}${Number(m.cantidad)}<small>${m.tipo === "entrada" ? "Entrada" : "Salida"}</small></td><td>${escapar(m.motivo)}</td><td>${Number(m.stockAnterior)} → <strong>${Number(m.stockResultante)}</strong></td></tr>`).join("")}</tbody></table></div>`
        : '<p class="empty-history">Todavía no hay movimientos. Registrá una entrada cuando tengas unidades disponibles.</p>';
      const page = history.paginacion;
      $("#stock-pages").innerHTML =
        page.paginas > 1
          ? `<button type="button" class="button secondary" data-stock-page="${page.pagina - 1}" ${page.hayAnterior ? "" : "disabled"}>Anterior</button><span class="muted">Página ${page.pagina} de ${page.paginas}</span><button type="button" class="button secondary" data-stock-page="${page.pagina + 1}" ${page.haySiguiente ? "" : "disabled"}>Siguiente</button>`
          : "";
    } catch (error) {
      if (request === stockRequest) {
        $("#stock-history").textContent = "No pudimos cargar el historial.";
        showError($("#stock-form"), error, "#stock-error");
      }
    } finally {
      if (request === stockRequest) {
        $("#stock-history").setAttribute("aria-busy", "false");
        $("#stock-pages").inert = false;
      }
    }
  }
  $("#stock-pages").addEventListener("click", (event) => {
    const button = event.target.closest("[data-stock-page]");
    if (!button || button.disabled) return;
    stockPage = Number(button.dataset.stockPage);
    stockLoad();
  });
  $("#stock-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    clearFormErrors(form);
    const cantidad = Number(form.elements.cantidad.value),
      motivo = form.elements.motivo.value.trim(),
      tipo = form.elements.tipo.value;
    if (!Number.isInteger(cantidad) || cantidad < 1 || cantidad > 1000000)
      fieldError(
        form,
        "cantidad",
        "Ingresá una cantidad entera entre 1 y 1000000.",
      );
    if (motivo.length < 3)
      fieldError(
        form,
        "motivo",
        "Indicá un motivo de al menos tres caracteres.",
      );
    if (form.querySelector("[aria-invalid]"))
      return form.querySelector("[aria-invalid]").focus();
    const button = $("#stock-submit");
    button.disabled = true;
    button.textContent = "Registrando…";
    try {
      await solicitar(`/productos/${stockId}/movimientos`, {
        method: "POST",
        token: state.token,
        body: { tipo, cantidad, motivo },
      });
      form.reset();
      stockPage = 1;
      await Promise.all([stockLoad(), loadCatalog()]);
      toast("Movimiento registrado y stock actualizado.");
    } catch (error) {
      showError(form, error, "#stock-error");
    } finally {
      button.disabled = false;
      button.textContent = "Registrar movimiento";
    }
  });
  document.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-action]");
    if (!button || state.user?.rol !== "admin") return;
    const id = Number(button.dataset.id);
    if (button.dataset.action === "stock") {
      stockId = id;
      stockPage = 1;
      $("#stock-form").reset();
      clearFormErrors($("#stock-form"));
      $("#stock-fields").disabled = true;
      $("#stock-product").textContent = "Cargando producto…";
      $("#stock-balance").textContent = "";
      $("#stock-history").textContent = "Cargando historial…";
      $("#stock-pages").innerHTML = "";
      openDialog("stock-dialog");
      await stockLoad();
    } else if (button.dataset.action === "reactivate") {
      button.disabled = true;
      try {
        await solicitar(`/productos/${id}`, {
          method: "PATCH",
          token: state.token,
          body: { activo: true },
        });
        await Promise.all([loadCatalog(), loadCategories()]);
        toast("Producto reactivado en el catálogo.");
      } catch (error) {
        if (error.status === 401)
          logout("Tu sesión terminó. Volvé a ingresar.");
        else toast(error.message);
        button.disabled = false;
      }
    }
  });
}
