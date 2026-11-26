import jwt from "jsonwebtoken";
import { config } from "../config/env.js";
import ApiError from "../utils/ApiError.js";
import { obtenerUsuarioActual } from "../services/usuariosService.js";
import { sesionValida } from "../services/sesionesService.js";

export default async function verificarToken(req, res, next) {
    const unauthorized = (message) => {
        res.set("WWW-Authenticate", "Bearer");
        return next(new ApiError(401, message));
    };
    const authHeader = req.headers.authorization;
    if (!authHeader)
        return unauthorized(
            "Acceso denegado. No se proporcionó un token de autenticación",
        );

    // El esquema no distingue mayúsculas, pero debe ser Bearer y contener un único token.
    const match = /^Bearer +(\S+)$/i.exec(authHeader);
    if (!match)
        return unauthorized("Usá el formato Authorization: Bearer <token>");

    let decoded;
    try {
        decoded = jwt.verify(match[1], config.jwtSecret, {
            algorithms: ["HS256"],
        });
    } catch {
        return unauthorized("Token inválido o expirado");
    }
    if (
        !decoded ||
        typeof decoded !== "object" ||
        !Number.isSafeInteger(decoded.id) ||
        decoded.id <= 0 ||
        !Number.isFinite(decoded.exp) ||
        typeof decoded.jti !== "string" ||
        !/^[a-f0-9-]{36}$/.test(decoded.jti)
    ) {
        return unauthorized("Token inválido o expirado");
    }

    // Los permisos se consultan en los datos actuales, sin confiar en un rol enviado en el JWT.
    // Las fallas de almacenamiento quedan fuera del catch de JWT y responden como errores internos.
    const usuario = await obtenerUsuarioActual(decoded.id);
    if (!usuario || !(await sesionValida(decoded.id, decoded.jti)))
        return unauthorized("Token inválido, expirado o sesión cerrada");
    req.usuario = usuario;
    req.sesionId = decoded.jti;
    next();
}

export function autenticarOpcional(req, res, next) {
    if (req.headers.authorization || req.query.incluirInactivos === "true")
        return verificarToken(req, res, next);
    next();
}
