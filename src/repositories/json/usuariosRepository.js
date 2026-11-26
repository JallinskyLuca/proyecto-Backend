import { crearStore, siguienteId, archivoPrivado } from "./store.js";
import { normalizarEmail } from "../../validators/validaciones.js";
const store = crearStore(archivoPrivado("usuarios"));
const coincide = (row, email) =>
    typeof row.email === "string" && normalizarEmail(row.email) === email;

export default {
    obtenerPorId: (id) => store.leer().find((row) => row.id === id) ?? null,
    obtenerPorEmail: (email) =>
        store.leer().find((row) => coincide(row, email)) ?? null,
    crear(datos) {
        const rows = store.leer();
        if (rows.some((row) => coincide(row, datos.email))) {
            throw Object.assign(new Error("Email duplicado"), {
                code: "EMAIL_DUPLICADO",
            });
        }
        const nuevo = { id: siguienteId(rows), ...datos };
        rows.push(nuevo);
        store.guardar(rows);
        return nuevo;
    },
    crearSesion(id, passwordEsperada, sesion) {
        const rows = store.leer(),
            user = rows.find((r) => r.id === id);
        if (!user || user.password !== passwordEsperada) return false;
        user.sesiones = (user.sesiones ?? []).filter(
            (s) => !s.revocadoEn && Date.parse(s.venceEn) > Date.now(),
        );
        user.sesiones.push(sesion);
        store.guardar(rows);
        return true;
    },
    sesionValida(id, hash) {
        const user = store.leer().find((r) => r.id === id);
        return Boolean(
            user?.sesiones?.some(
                (s) =>
                    s.idHash === hash &&
                    !s.revocadoEn &&
                    Date.parse(s.venceEn) > Date.now(),
            ),
        );
    },
    revocarSesion(id, hash) {
        const rows = store.leer(),
            user = rows.find((r) => r.id === id);
        const session = user?.sesiones?.find((s) => s.idHash === hash);
        if (session) {
            session.revocadoEn = new Date().toISOString();
            store.guardar(rows);
        }
    },
    cambiarPassword(id, passwordEsperada, nuevoHash) {
        const rows = store.leer(),
            user = rows.find((r) => r.id === id);
        if (!user || user.password !== passwordEsperada) return false;
        user.password = nuevoHash;
        user.sesiones = [];
        store.guardar(rows);
        return true;
    },
    cambiarRol(email, rol) {
        const rows = store.leer();
        const matches = rows.filter((row) => coincide(row, email));
        if (matches.length > 1)
            throw Object.assign(new Error("Emails duplicados"), {
                code: "EMAIL_AMBIGUO",
            });
        if (!matches.length) return null;
        matches[0].rol = rol;
        store.guardar(rows);
        return matches[0];
    },
};
