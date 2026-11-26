import {
    registrarUsuario,
    iniciarSesion,
    cambiarPassword,
} from "../services/authService.js";
import { cerrarSesion } from "../services/sesionesService.js";

export function me(req, res) {
    res.status(200).json({ status: "success", data: req.usuario });
}
export async function logout(req, res) {
    await cerrarSesion(req.usuario.id, req.sesionId);
    res.json({ status: "success", message: "Sesión cerrada en el servidor" });
}
export async function password(req, res) {
    await cambiarPassword(req.usuario.id, req.body);
    res.json({
        status: "success",
        message:
            "Contraseña actualizada. Todas las sesiones se cerraron; ingresá nuevamente.",
    });
}

export async function registrar(req, res) {
    const data = await registrarUsuario(req.body);
    res.status(201).json({
        status: "success",
        message: "¡Usuario registrado con éxito!",
        data,
    });
}
export async function login(req, res) {
    const result = await iniciarSesion(req.body);
    res.status(200).json({
        status: "success",
        message: "¡Inicio de sesión exitoso!",
        ...result,
    });
}
