import test from "node:test";
import { crearApiDePrueba } from "./helpers/apiFixture.js";
import {
    productosCatalogo,
    comprobarConsultaCatalogo,
} from "./helpers/catalogCases.js";

test("catálogo JSON: filtros, búsqueda y paginación por HTTP", async (t) => {
    const api = await crearApiDePrueba(t, { productos: productosCatalogo });
    await comprobarConsultaCatalogo(t, api);
});
