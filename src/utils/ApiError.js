// Error esperado de la API: se puede mostrar al cliente sin exponer datos internos.
export default class ApiError extends Error {
    constructor(statusCode, message, details) {
        super(message);
        this.name = "ApiError";
        this.statusCode = statusCode;
        this.details = details;
    }
}
