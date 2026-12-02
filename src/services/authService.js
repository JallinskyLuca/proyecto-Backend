import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { config } from "../config/env.js";
import usuarios from "../repositories/usuariosRepository.js";
import { validarCredenciales } from "../validators/validaciones.js";
import { ROLES } from "../utils/roles.js";
import ApiError from "../utils/ApiError.js";
import { usuarioPublico } from "./usuariosService.js";
import { randomUUID } from "node:crypto";
import { hashSesion } from "./sesionesService.js";
import { validarCambioPassword } from "../validators/validaciones.js";
// Mantener el costo bcrypt también cuando el email no existe; el resultado sigue siendo 401.
const hashInexistente = bcrypt.hashSync("cuenta-inexistente-sin-acceso", 10);

export async function registrarUsuario(body) {
    const { email, password } = validarCredenciales(body, { registro: true });
    if (await usuarios.obtenerPorEmail(email))
        throw new ApiError(409, "El email ya se encuentra registrado");
    const hash = await bcrypt.hash(password, 10);
    try {
        return usuarioPublico(
            await usuarios.crear({ email, password: hash, rol: ROLES.USUARIO }),
        );
    } catch (error) {
        if (error.code === "EMAIL_DUPLICADO")
            throw new ApiError(409, "El email ya se encuentra registrado");
        throw error;
    }
}

export async function iniciarSesion(body) {
    const { email, password } = validarCredenciales(body);
    const usuario = await usuarios.obtenerPorEmail(email);
    const coincide = await bcrypt.compare(password, usuario?.password ?? hashInexistente);
    if (!usuario || !coincide) {
        throw new ApiError(
            401,
            "Credenciales inválidas (email o contraseña incorrectos)",
        );
    }
    const jti = randomUUID();
    const token = jwt.sign({ id: usuario.id, email }, config.jwtSecret, {
        expiresIn: "1h",
        algorithm: "HS256",
        jwtid: jti,
    });
    const venceEn = new Date(jwt.decode(token).exp * 1000).toISOString();
    if (
        !(await usuarios.crearSesion(usuario.id, usuario.password, {
            idHash: hashSesion(jti),
            venceEn,
        }))
    )
        throw new ApiError(
            401,
            "Las credenciales cambiaron. Volvé a ingresar.",
        );
    return {
        token,
        data: usuarioPublico(usuario),
    };
}

export async function cambiarPassword(id, body) {
    const { passwordActual, passwordNueva } = validarCambioPassword(body);
    const user = await usuarios.obtenerPorId(id);
    if (!user || !(await bcrypt.compare(passwordActual, user.password)))
        throw new ApiError(400, "La contraseña actual no es correcta", [
            {
                field: "passwordActual",
                message: "Comprobá tu contraseña actual",
            },
        ]);
    const hash = await bcrypt.hash(passwordNueva, 10);
    if (!(await usuarios.cambiarPassword(id, user.password, hash)))
        throw new ApiError(
            409,
            "La cuenta cambió durante la operación. Volvé a ingresar.",
        );
}
