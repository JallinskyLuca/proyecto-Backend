import * as service from "../services/configuracionesService.js";
import ApiError from "../utils/ApiError.js";
export async function opciones(req, res) {
    if (Object.keys(req.query).length)
        throw new ApiError(
            400,
            "Este listado no admite parámetros de consulta",
        );
    res.json({ status: "success", data: await service.listarOpciones() });
}
export async function validar(req, res) {
    res.json({
        status: "success",
        data: await service.validarConfiguracion(req.body),
    });
}
