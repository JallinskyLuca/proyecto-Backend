import usuarios from "../repositories/usuariosRepository.js";
import { obtenerRol, ROLES } from "../utils/roles.js";
import { normalizarEmail } from "../validators/validaciones.js";
import ApiError from "../utils/ApiError.js";

export function usuarioPublico(usuario) {
    return {
        id: usuario.id,
        email: normalizarEmail(usuario.email),
        rol: obtenerRol(usuario),
    };
}
export async function obtenerUsuarioActual(id) {
    const usuario = await usuarios.obtenerPorId(id);
    return usuario ? usuarioPublico(usuario) : null;
}
export async function cambiarRol(email, rol) {
    if (
        typeof email !== "string" ||
        !email.trim() ||
        !Object.values(ROLES).includes(rol)
    ) {
        throw new ApiError(
            400,
            "Uso: npm run user:role -- --email correo@example.com --rol admin (o usuario)",
        );
    }
    try {
        const usuario = await usuarios.cambiarRol(normalizarEmail(email), rol);
        if (!usuario)
            throw new ApiError(
                404,
                "No existe una cuenta con ese email. Registrala primero.",
            );
        return usuarioPublico(usuario);
    } catch (error) {
        if (error.code === "EMAIL_AMBIGUO")
            throw new ApiError(
                409,
                "Hay emails duplicados en los datos anteriores. Revisalos antes de asignar permisos.",
            );
        throw error;
    }
}
