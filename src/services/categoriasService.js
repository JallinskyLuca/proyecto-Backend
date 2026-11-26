import categorias from "../repositories/categoriasRepository.js";
import { validarId, validarCategoria } from "../validators/validaciones.js";
import { operacionCatalogo } from "./erroresCatalogo.js";
import ApiError from "../utils/ApiError.js";
export const listarCategorias = (incluirInactivos = false) =>
    categorias.listar(incluirInactivos);
export const crearCategoria = (body) =>
    operacionCatalogo(() => categorias.crear(validarCategoria(body)));
export const actualizarCategoria = (id, body) =>
    operacionCatalogo(async () => {
        const result = await categorias.actualizar(
            validarId(id),
            validarCategoria(body),
        );
        if (!result) throw new ApiError(404, "Categoría no encontrada");
        return result;
    });
