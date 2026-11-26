import ApiError from "../utils/ApiError.js";
import { IMAGENES } from "../utils/productos.js";
import { validarEspecificaciones } from "./especificaciones.js";

function errorValidacion(details) {
    return new ApiError(400, "Los datos enviados no son válidos", details);
}

export function validarObjeto(body, camposPermitidos) {
    if (!body || typeof body !== "object" || Array.isArray(body)) {
        throw errorValidacion([
            {
                field: "body",
                message: "Enviar un objeto con los campos de la solicitud",
            },
        ]);
    }
    const desconocidos = Object.keys(body).filter(
        (campo) => !camposPermitidos.includes(campo),
    );
    if (desconocidos.length) {
        throw errorValidacion(
            desconocidos.map((field) => ({
                field,
                message: "Campo no permitido",
            })),
        );
    }
}

function validarTexto(value, field, maximo, details) {
    const texto = typeof value === "string" ? value.trim() : undefined;
    if (!texto || Array.from(texto).length > maximo) {
        details.push({
            field,
            message: `Debe ser un texto de entre 1 y ${maximo} caracteres, sin contar espacios exteriores`,
        });
        return;
    }
    return texto;
}

export function validarId(value) {
    const id = Number(value);
    if (!/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(id)) {
        throw errorValidacion([
            {
                field: "id",
                message:
                    "Debe ser un entero positivo seguro, sin letras, decimales ni ceros iniciales",
            },
        ]);
    }
    return id;
}

export function validarProducto(body, { parcial = false } = {}) {
    validarObjeto(body, [
        "nombre",
        "categoria",
        "categoriaId",
        "precio",
        "descripcion",
        "marca",
        "sku",
        "imagen",
        "activo",
        "especificaciones",
    ]);
    if (parcial && Object.keys(body).length === 0) {
        throw errorValidacion([
            {
                field: "body",
                message:
                    "Enviar al menos uno de estos campos: nombre, categoria o precio",
            },
        ]);
    }
    const details = [];
    const producto = {};
    if (!parcial || Object.hasOwn(body, "nombre"))
        producto.nombre = validarTexto(body.nombre, "nombre", 120, details);
    if (Object.hasOwn(body, "categoriaId")) {
        if (!Number.isSafeInteger(body.categoriaId) || body.categoriaId < 1)
            details.push({
                field: "categoriaId",
                message: "Elegí una categoría válida",
            });
        else producto.categoriaId = body.categoriaId;
    }
    if (
        Object.hasOwn(body, "categoria") ||
        (!parcial && !Object.hasOwn(body, "categoriaId"))
    )
        producto.categoria = validarTexto(
            body.categoria,
            "categoria",
            80,
            details,
        );
    if (!parcial || Object.hasOwn(body, "precio")) {
        if (
            typeof body.precio !== "number" ||
            !Number.isFinite(body.precio) ||
            body.precio <= 0 ||
            body.precio > Number.MAX_SAFE_INTEGER
        ) {
            details.push({
                field: "precio",
                message:
                    "Debe ser un número finito mayor que cero y menor o igual a 9007199254740991; no enviar texto ni null",
            });
        } else {
            producto.precio = body.precio;
        }
    }
    if (Object.hasOwn(body, "descripcion")) {
        if (
            typeof body.descripcion !== "string" ||
            Array.from(body.descripcion.trim()).length > 2000
        )
            details.push({
                field: "descripcion",
                message: "Enviar texto de hasta 2000 caracteres",
            });
        else producto.descripcion = body.descripcion.trim();
    }
    if (Object.hasOwn(body, "marca"))
        producto.marca = validarTexto(body.marca, "marca", 80, details);
    if (Object.hasOwn(body, "sku")) {
        if (
            typeof body.sku !== "string" ||
            !/^[A-Z0-9][A-Z0-9_-]{2,39}$/.test(body.sku.trim().toUpperCase())
        )
            details.push({
                field: "sku",
                message:
                    "Usar entre 3 y 40 letras, números, guiones o guiones bajos",
            });
        else producto.sku = body.sku.trim().toUpperCase();
    }
    if (Object.hasOwn(body, "imagen")) {
        if (!IMAGENES.includes(body.imagen))
            details.push({
                field: "imagen",
                message: "Elegí una imagen del catálogo local",
            });
        else producto.imagen = body.imagen;
    }
    if (Object.hasOwn(body, "activo")) {
        if (typeof body.activo !== "boolean")
            details.push({ field: "activo", message: "Enviar true o false" });
        else producto.activo = body.activo;
    }
    if (details.length) throw errorValidacion(details);
    if (Object.hasOwn(body, "especificaciones"))
        producto.especificaciones = validarEspecificaciones(
            body.especificaciones,
        );
    return producto;
}

export function validarCategoria(body) {
    validarObjeto(body, ["nombre"]);
    const details = [];
    const nombre = validarTexto(body.nombre, "nombre", 80, details);
    if (details.length) throw errorValidacion(details);
    return { nombre };
}
export function validarMovimiento(body) {
    validarObjeto(body, ["tipo", "cantidad", "motivo"]);
    const details = [];
    if (!["entrada", "salida"].includes(body.tipo))
        details.push({ field: "tipo", message: "Elegí entrada o salida" });
    if (
        !Number.isInteger(body.cantidad) ||
        body.cantidad < 1 ||
        body.cantidad > 1000000
    )
        details.push({
            field: "cantidad",
            message: "Enviar una cantidad entera entre 1 y 1000000",
        });
    const motivo = validarTexto(body.motivo, "motivo", 500, details);
    if (motivo && Array.from(motivo).length < 3)
        details.push({
            field: "motivo",
            message: "Escribí un motivo de al menos tres caracteres",
        });
    if (details.length) throw errorValidacion(details);
    return { tipo: body.tipo, cantidad: body.cantidad, motivo };
}
export function validarCambioPassword(body) {
    validarObjeto(body, ["passwordActual", "passwordNueva"]);
    const details = [];
    for (const field of ["passwordActual", "passwordNueva"]) {
        const p = body[field];
        if (
            typeof p !== "string" ||
            !p.trim() ||
            Buffer.byteLength(p, "utf8") > 72 ||
            (field === "passwordNueva" && Array.from(p).length < 8)
        )
            details.push({
                field,
                message:
                    field === "passwordNueva"
                        ? "Usar al menos ocho caracteres y hasta 72 bytes UTF-8"
                        : "Ingresá tu contraseña actual (hasta 72 bytes)",
            });
    }
    if (body.passwordActual === body.passwordNueva)
        details.push({
            field: "passwordNueva",
            message: "La nueva contraseña debe ser diferente",
        });
    if (details.length) throw errorValidacion(details);
    return body;
}

export function normalizarEmail(email) {
    return email.trim().toLowerCase();
}

export function validarCredenciales(body, { registro = false } = {}) {
    validarObjeto(body, ["email", "password"]);
    const details = [];
    let email;
    if (typeof body.email !== "string") {
        details.push({
            field: "email",
            message: "Debe ser un email con formato válido",
        });
    } else {
        email = normalizarEmail(body.email);
        if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email)) {
            details.push({
                field: "email",
                message:
                    "Debe ser un email con formato válido y hasta 254 caracteres",
            });
        }
    }
    const password = body.password;
    if (typeof password !== "string" || !password.trim()) {
        details.push({
            field: "password",
            message: "Debe ser un texto no vacío",
        });
    } else if (Buffer.byteLength(password, "utf8") > 72) {
        details.push({
            field: "password",
            message: "No debe superar los 72 bytes en UTF-8 que admite bcrypt",
        });
    } else if (registro && Array.from(password).length < 8) {
        details.push({
            field: "password",
            message: "Debe tener al menos 8 caracteres al registrar una cuenta",
        });
    }
    if (details.length) throw errorValidacion(details);
    // La contraseña conserva sus espacios, mayúsculas y símbolos.
    return { email, password };
}
