import productos from "../repositories/productosRepository.js";
import {
    validarId,
    validarProducto,
    validarMovimiento,
} from "../validators/validaciones.js";
import {
    validarConsultaCatalogo,
    validarPaginaMovimientos,
} from "../validators/consultaCatalogo.js";
import { generarSku, paginar } from "../utils/productos.js";
import { operacionCatalogo } from "./erroresCatalogo.js";
import { listarCategorias as categorias } from "./categoriasService.js";
import ApiError from "../utils/ApiError.js";
const encontrado = (p) => {
    if (!p) throw new ApiError(404, "Producto no encontrado");
    return p;
};
export async function listarProductos(query, admin = false) {
    const f = validarConsultaCatalogo(query);
    if (f.incluirInactivos && !admin)
        throw new ApiError(
            403,
            "Solo un administrador puede consultar productos inactivos",
        );
    const { data, total } = await productos.listar(f);
    return paginar(data, total, f.pagina, f.limite);
}
export const listarCategorias = () => categorias();
export async function obtenerProducto(id, admin = false) {
    const p = encontrado(await productos.obtenerPorId(validarId(id)));
    if (!p.activo && !admin) throw new ApiError(404, "Producto no encontrado");
    return p;
}
export const crearProducto = (body) =>
    operacionCatalogo(() => {
        const data = validarProducto(body);
        return productos.crear({ ...data, sku: data.sku ?? generarSku() });
    });
export const reemplazarProducto = (id, body) =>
    operacionCatalogo(async () =>
        encontrado(
            await productos.reemplazar(validarId(id), validarProducto(body)),
        ),
    );
export const actualizarProducto = (id, body) =>
    operacionCatalogo(async () =>
        encontrado(
            await productos.actualizar(
                validarId(id),
                validarProducto(body, { parcial: true }),
            ),
        ),
    );
export const eliminarProducto = (id) =>
    operacionCatalogo(async () =>
        encontrado(await productos.eliminar(validarId(id))),
    );
export const moverStock = (id, body, usuarioId) =>
    operacionCatalogo(async () =>
        encontrado(
            await productos.moverStock(
                validarId(id),
                validarMovimiento(body),
                usuarioId,
            ),
        ),
    );
export async function listarMovimientos(id, query) {
    const validId = validarId(id),
        f = validarPaginaMovimientos(query);
    encontrado(await productos.obtenerPorId(validId));
    const { data, total } = await productos.listarMovimientos(validId, f);
    return paginar(data, total, f.pagina, f.limite);
}
