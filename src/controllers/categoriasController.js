import * as service from "../services/categoriasService.js";
export async function listar(req, res) {
    res.json({ status: "success", data: await service.listarCategorias() });
}
export async function crear(req, res) {
    res.status(201).json({
        status: "success",
        data: await service.crearCategoria(req.body),
    });
}
export async function actualizar(req, res) {
    res.json({
        status: "success",
        data: await service.actualizarCategoria(req.params.id, req.body),
    });
}
