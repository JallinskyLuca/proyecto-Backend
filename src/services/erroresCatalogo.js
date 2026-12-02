import ApiError from "../utils/ApiError.js";
export async function operacionCatalogo(work) {
    try {
        return await work();
    } catch (e) {
        if (
            e.code === "SKU_DUPLICADO" ||
            (e.code === "23505" && e.constraint === "productos_sku_key")
        )
            throw new ApiError(409, "El SKU ya pertenece a otro producto", [
                { field: "sku", message: "Usá un SKU único" },
            ]);
        if (
            e.code === "CATEGORIA_DUPLICADA" ||
            (e.code === "23505" && e.constraint === "categorias_clave_key")
        )
            throw new ApiError(409, "Ya existe una categoría con ese nombre", [
                {
                    field: "nombre",
                    message: "Elegí otro nombre o usá la categoría existente",
                },
            ]);
        if (["CATEGORIA_INEXISTENTE", "CATEGORIA_NO_COINCIDE"].includes(e.code))
            throw new ApiError(400, "La categoría indicada no es válida", [
                {
                    field: "categoriaId",
                    message:
                        "Elegí una categoría existente y coherente con su nombre",
                },
            ]);
        const conflictos = {
            STOCK_INSUFICIENTE: "No hay stock suficiente para esa salida",
            STOCK_RESERVADO: "La salida consumiría unidades reservadas por pedidos pendientes",
            STOCK_EXCESIVO: "El movimiento supera el máximo de stock permitido",
            PRODUCTO_INACTIVO:
                "Reactivá el producto antes de registrar movimientos",
        };
        if (conflictos[e.code]) throw new ApiError(409, conflictos[e.code]);
        throw e;
    }
}
