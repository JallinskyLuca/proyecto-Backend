import { crearStore, siguienteId, archivoPrivado } from "./store.js";
import { normalizarTexto } from "../../validators/consultaCatalogo.js";
import { errorDatos } from "../../utils/errorDatos.js";
export const productosStore = crearStore(archivoPrivado("productos"));
export const categoriasStore = crearStore(archivoPrivado("categorias"));
export function categoriaPara(datos, categorias, crear = true) {
    if (datos.categoriaId !== undefined) {
        const c = categorias.find((c) => c.id === datos.categoriaId);
        if (!c) throw errorDatos("CATEGORIA_INEXISTENTE");
        if (datos.categoria && normalizarTexto(datos.categoria) !== c.valor)
            throw errorDatos("CATEGORIA_NO_COINCIDE");
        return c;
    }
    if (!datos.categoria) return undefined;
    const valor = normalizarTexto(datos.categoria);
    let c = categorias.find((c) => c.valor === valor);
    if (!c && crear) {
        c = {
            id: siguienteId(categorias),
            nombre: datos.categoria.trim(),
            valor,
        };
        categorias.push(c);
    }
    return c;
}
export function leerCatalogo() {
    const rows = productosStore.leer(),
        categorias = categoriasStore.leer();
    for (const row of rows) {
        if (
            row.categoriaId &&
            row.sku &&
            row.creadoEn &&
            row.stock !== undefined
        )
            continue;
        const c = categoriaPara(row, categorias);
        Object.assign(row, {
            descripcion: "",
            marca: "Sin especificar",
            sku: `GEB-${String(row.id).padStart(6, "0")}`,
            imagen: "hero",
            activo: true,
            stock: 0,
            creadoEn: new Date().toISOString(),
            actualizadoEn: new Date().toISOString(),
            ...row,
            categoriaId: c.id,
        });
    }
    return { rows, categorias };
}
export function publico(row, categorias) {
    if (!row) return null;
    const { movimientos, ...p } = row;
    return {
        ...p,
        especificaciones: p.especificaciones ?? null,
        categoria:
            categorias.find((c) => c.id === row.categoriaId)?.nombre ??
            row.categoria,
    };
}
export function comprobarSku(rows, sku, id) {
    if (rows.some((r) => r.id !== id && r.sku === sku))
        throw errorDatos("SKU_DUPLICADO");
}
