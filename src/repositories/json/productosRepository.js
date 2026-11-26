import { siguienteId } from "./store.js";
import {
    productosStore,
    categoriasStore,
    leerCatalogo,
    categoriaPara,
    publico,
    comprobarSku,
} from "./catalogoStore.js";
import { normalizarTexto } from "../../validators/consultaCatalogo.js";
import { errorDatos } from "../../utils/errorDatos.js";
function actualizar(id, datos) {
    const { rows, categorias } = leerCatalogo(),
        row = rows.find((r) => r.id === id);
    if (!row) return null;
    comprobarSku(rows, datos.sku ?? row.sku, id);
    const c = categoriaPara(datos, categorias);
    Object.assign(
        row,
        datos,
        c ? { categoriaId: c.id, categoria: c.nombre } : {},
        { actualizadoEn: new Date().toISOString() },
    );
    categoriasStore.guardar(categorias);
    productosStore.guardar(rows);
    return publico(row, categorias);
}
export default {
    listar(f) {
        const { rows, categorias } = leerCatalogo();
        const palabras = f.buscar.split(/\s+/).filter(Boolean);
        const found = rows
            .map((r) => publico(r, categorias))
            .filter(
                (r) =>
                    (f.incluirInactivos || r.activo) &&
                    palabras.every((w) =>
                        normalizarTexto(
                            `${r.nombre} ${r.categoria} ${r.marca} ${r.sku}`,
                        ).includes(w),
                    ) &&
                    (!f.categoria ||
                        normalizarTexto(r.categoria) === f.categoria) &&
                    (f.precioMin === null || r.precio >= f.precioMin) &&
                    (f.precioMax === null || r.precio <= f.precioMax),
            );
        found.sort((a, b) => {
            if (f.orden === "precio_asc")
                return a.precio - b.precio || a.id - b.id;
            if (f.orden === "precio_desc")
                return b.precio - a.precio || a.id - b.id;
            if (f.orden === "id_desc") return b.id - a.id;
            if (f.orden === "nombre_asc") {
                const x = normalizarTexto(a.nombre),
                    y = normalizarTexto(b.nombre);
                return (x < y ? -1 : x > y ? 1 : 0) || a.id - b.id;
            }
            return a.id - b.id;
        });
        return {
            data: found.slice(f.offset, f.offset + f.limite),
            total: found.length,
        };
    },
    obtenerPorId(id) {
        const { rows, categorias } = leerCatalogo();
        return publico(
            rows.find((r) => r.id === id),
            categorias,
        );
    },
    crear(datos) {
        const { rows, categorias } = leerCatalogo();
        comprobarSku(rows, datos.sku);
        const c = categoriaPara(datos, categorias);
        const row = {
            id: siguienteId(rows),
            descripcion: "",
            marca: "Sin especificar",
            imagen: "hero",
            activo: true,
            stock: 0,
            creadoEn: new Date().toISOString(),
            actualizadoEn: new Date().toISOString(),
            ...datos,
            categoriaId: c.id,
            categoria: c.nombre,
        };
        rows.push(row);
        categoriasStore.guardar(categorias);
        productosStore.guardar(rows);
        return publico(row, categorias);
    },
    reemplazar: actualizar,
    actualizar,
    eliminar(id) {
        const p = this.obtenerPorId(id);
        return p?.activo ? actualizar(id, { activo: false }) : null;
    },
    moverStock(id, m, usuarioId) {
        const { rows, categorias } = leerCatalogo(),
            p = rows.find((r) => r.id === id);
        if (!p) return null;
        if (!p.activo) throw errorDatos("PRODUCTO_INACTIVO");
        const stock =
            p.stock + (m.tipo === "entrada" ? m.cantidad : -m.cantidad);
        if (stock < 0) throw errorDatos("STOCK_INSUFICIENTE");
        if (stock > 2147483647) throw errorDatos("STOCK_EXCESIVO");
        const all = rows.flatMap((r) => r.movimientos ?? []);
        const movimiento = {
            id: siguienteId(all),
            productoId: id,
            usuarioId,
            ...m,
            stockAnterior: p.stock,
            stockResultante: stock,
            creadoEn: new Date().toISOString(),
        };
        p.movimientos ??= [];
        p.movimientos.push(movimiento);
        p.stock = stock;
        p.actualizadoEn = movimiento.creadoEn;
        productosStore.guardar(rows);
        return { producto: publico(p, categorias), movimiento };
    },
    listarMovimientos(id, f) {
        const { rows } = leerCatalogo();
        const data = [
            ...(rows.find((r) => r.id === id)?.movimientos ?? []),
        ].reverse();
        return {
            data: data.slice(f.offset, f.offset + f.limite),
            total: data.length,
        };
    },
};
