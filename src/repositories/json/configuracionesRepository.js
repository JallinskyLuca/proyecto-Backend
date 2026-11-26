import { leerCatalogo, publico } from "./catalogoStore.js";
import { normalizarTexto } from "../../validators/consultaCatalogo.js";
const mapear = (p, categorias) => ({
    ...publico(p, categorias),
    precio: String(p.precio),
});
export default {
    obtenerSeleccion(ids) {
        const { rows, categorias } = leerCatalogo();
        return rows
            .filter((p) => ids.includes(p.id))
            .map((p) => mapear(p, categorias));
    },
    listarOpciones() {
        const { rows, categorias } = leerCatalogo();
        return rows
            .filter((p) => p.activo && p.especificaciones)
            .map((p) => mapear(p, categorias))
            .sort((a, b) => {
                const x = normalizarTexto(a.nombre),
                    y = normalizarTexto(b.nombre);
                return (x < y ? -1 : x > y ? 1 : 0) || a.id - b.id;
            });
    },
};
