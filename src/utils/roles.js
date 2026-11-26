export const ROLES = Object.freeze({ ADMIN: "admin", USUARIO: "usuario" });

// Los registros del curso que todavía no tienen rol son usuarios comunes.
// Un valor desconocido nunca concede permisos de administrador.
export function obtenerRol(usuario) {
    return usuario.rol ?? ROLES.USUARIO;
}
