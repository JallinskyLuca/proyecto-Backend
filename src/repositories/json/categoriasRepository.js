import {
    categoriasStore,
    productosStore,
    leerCatalogo,
} from "./catalogoStore.js";
import { siguienteId } from "./store.js";
import { normalizarTexto } from "../../validators/consultaCatalogo.js";
import { errorDatos } from "../../utils/errorDatos.js";
function guardar(datos, id) {
    const { rows, categorias } = leerCatalogo();
    const valor = normalizarTexto(datos.nombre);
    if (categorias.some((c) => c.valor === valor && c.id !== id))
        throw errorDatos("CATEGORIA_DUPLICADA");
    const c = id
        ? categorias.find((c) => c.id === id)
        : { id: siguienteId(categorias) };
    if (!c) return null;
    Object.assign(c, { nombre: datos.nombre, valor });
    if (!id) categorias.push(c);
    categoriasStore.guardar(categorias);
    productosStore.guardar(rows);
    return {
        ...c,
        cantidad: rows.filter((p) => p.categoriaId === c.id && p.activo).length,
    };
}
export default {
    listar(incluirInactivos = false) {
        const { rows, categorias } = leerCatalogo();
        return categorias
            .map((c) => ({
                ...c,
                cantidad: rows.filter(
                    (p) =>
                        p.categoriaId === c.id &&
                        (incluirInactivos || p.activo),
                ).length,
            }))
            .sort((a, b) =>
                a.valor < b.valor ? -1 : a.valor > b.valor ? 1 : 0,
            );
    },
    crear: (datos) => guardar(datos),
    actualizar: (id, datos) => guardar(datos, id),
};
