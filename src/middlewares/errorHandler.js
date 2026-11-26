import ApiError from "../utils/ApiError.js";

// Debe ser el último middleware. Los cuatro parámetros identifican un manejador de errores.
export default function errorHandler(error, req, res, next) {
    if (res.headersSent) return next(error);

    if (error instanceof ApiError) {
        return res.status(error.statusCode).json({
            status: "error",
            message: error.message,
            ...(error.details ? { details: error.details } : {}),
        });
    }

    // Estos tipos son errores del cuerpo HTTP, no errores al leer archivos JSON.
    const bodyErrors = {
        "entity.parse.failed": [
            400,
            "El cuerpo de la solicitud debe contener JSON válido",
        ],
        "entity.too.large": [
            413,
            "El cuerpo de la solicitud supera el límite de 100kb",
        ],
        "parameters.too.many": [
            413,
            "La solicitud contiene demasiados parámetros",
        ],
        "charset.unsupported": [
            415,
            "La codificación de caracteres no está soportada",
        ],
        "encoding.unsupported": [
            415,
            "La codificación del contenido no está soportada",
        ],
        "request.size.invalid": [
            400,
            "El tamaño del cuerpo de la solicitud es inválido",
        ],
    };
    const bodyError = Object.hasOwn(bodyErrors, error.type)
        ? bodyErrors[error.type]
        : undefined;
    if (bodyError)
        return res
            .status(bodyError[0])
            .json({ status: "error", message: bodyError[1] });

    if (error instanceof URIError) {
        return res
            .status(400)
            .json({
                status: "error",
                message: "La ruta contiene una codificación inválida",
            });
    }

    // No enviamos rutas del sistema, contraseñas, claves ni stack traces en las respuestas.
    console.error(
        "Error interno de la API:",
        error.code ?? error.name ?? "Error",
    );
    return res
        .status(500)
        .json({
            status: "error",
            message: "Ocurrió un error interno en el servidor",
        });
}
