import { createHash } from "node:crypto";
import usuarios from "../repositories/usuariosRepository.js";
export const hashSesion = (jti) =>
    createHash("sha256").update(jti).digest("hex");
export const sesionValida = (id, jti) =>
    usuarios.sesionValida(id, hashSesion(jti));
export const cerrarSesion = (id, jti) =>
    usuarios.revocarSesion(id, hashSesion(jti));
