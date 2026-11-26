import * as service from "../services/productosService.js";

export async function listar(req, res) {
    res.status(200).json({
        status: "success",
        ...(await service.listarProductos(
            req.query,
            req.usuario?.rol === "admin",
        )),
    });
}
export async function categorias(req, res) {
    res.status(200).json({
        status: "success",
        data: await service.listarCategorias(),
    });
}
export async function obtener(req, res) {
    res.status(200).json({
        status: "success",
        data: await service.obtenerProducto(
            req.params.id,
            req.usuario?.rol === "admin",
        ),
    });
}
export async function crear(req, res) {
    res.status(201).json({
        status: "success",
        data: await service.crearProducto(req.body),
    });
}
export async function reemplazar(req, res) {
    res.status(200).json({
        status: "success",
        data: await service.reemplazarProducto(req.params.id, req.body),
    });
}
export async function actualizar(req, res) {
    res.status(200).json({
        status: "success",
        data: await service.actualizarProducto(req.params.id, req.body),
    });
}
export async function eliminar(req, res) {
    const data = await service.eliminarProducto(req.params.id);
    res.status(200).json({
        status: "success",
        message: "Producto desactivado; su historial se conserva",
        data,
    });
}
export async function movimientos(req, res) {
    res.json({
        status: "success",
        ...(await service.listarMovimientos(req.params.id, req.query)),
    });
}
export async function stock(req, res) {
    res.status(201).json({
        status: "success",
        data: await service.moverStock(req.params.id, req.body, req.usuario.id),
    });
}
