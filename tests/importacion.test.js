import test from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import { validarImportacion } from "../src/database/importarJson.js";

const producto = {
    id: 8,
    nombre: "  Teclado  ",
    categoria: " Pruebas ",
    precio: 100.5,
};
const usuario = {
    id: 4,
    email: " CUENTA@Example.COM ",
    password: bcrypt.hashSync("x", 10),
};

test("importación: normaliza copias y conserva IDs y hashes sin modificar los originales", () => {
    const productos = [structuredClone(producto)];
    const usuarios = [structuredClone(usuario)];
    const before = structuredClone({ productos, usuarios });
    const result = validarImportacion(productos, usuarios);
    assert.deepEqual(result.productos, [
        { id: 8, nombre: "Teclado", categoria: "Pruebas", precio: 100.5 },
    ]);
    assert.deepEqual(result.usuarios, [
        {
            id: 4,
            email: "cuenta@example.com",
            password: usuario.password,
            rol: "usuario",
        },
    ]);
    assert.deepEqual({ productos, usuarios }, before);
});

test("importación: rechaza listas y registros inválidos", () => {
    for (const value of [null, {}, "texto"])
        assert.throws(() => validarImportacion(value, []));
    for (const value of [null, [], 1])
        assert.throws(() => validarImportacion([value], []));
    for (const value of [null, [], 1])
        assert.throws(() => validarImportacion([], [value]));
});

test("importación: rechaza IDs inválidos o duplicados antes de conectarse", () => {
    for (const id of [
        0,
        -1,
        1.5,
        "1",
        Number.MAX_SAFE_INTEGER,
        Number.MAX_SAFE_INTEGER + 1,
    ]) {
        assert.throws(() => validarImportacion([{ ...producto, id }], []));
        assert.throws(() => validarImportacion([], [{ ...usuario, id }]));
    }
    assert.throws(() => validarImportacion([producto, producto], []));
    assert.throws(() => validarImportacion([], [usuario, usuario]));
});

test("importación: rechaza productos inválidos y campos que no podría conservar", () => {
    for (const precio of [null, 0, -1, "100", Infinity])
        assert.throws(() => validarImportacion([{ ...producto, precio }], []));
    assert.throws(() => validarImportacion([{ ...producto, stock: 10 }], []));
    assert.throws(() =>
        validarImportacion([{ ...producto, nombre: "   " }], []),
    );
});

test("importación: detecta emails duplicados después de normalizar", () => {
    assert.throws(
        () =>
            validarImportacion(
                [],
                [usuario, { ...usuario, id: 9, email: "cuenta@example.com" }],
            ),
        /emails duplicados/,
    );
    assert.throws(() =>
        validarImportacion([], [{ ...usuario, email: "invalido" }]),
    );
    assert.throws(() => validarImportacion([], [{ ...usuario, email: null }]));
});

test("importación: rechaza contraseñas en texto plano, hashes inválidos y roles desconocidos", () => {
    for (const password of [
        "texto-plano",
        null,
        usuario.password.replace("$10$", "$99$"),
    ]) {
        assert.throws(() => validarImportacion([], [{ ...usuario, password }]));
    }
    assert.throws(() =>
        validarImportacion([], [{ ...usuario, rol: "superadmin" }]),
    );
    assert.throws(() =>
        validarImportacion([], [{ ...usuario, campoDesconocido: true }]),
    );
});
