import test from "node:test";
import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import path from "node:path";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { crearApiDePrueba } from "./helpers/apiFixture.js";

test("API: permisos, Bearer y cambios de rol con datos aislados", async (t) => {
    const password = "ClaveDeSeguridad123!";
    const hash = bcrypt.hashSync(password, 10);
    const usuarios = [
        { id: 1, email: "admin@example.com", password: hash, rol: "admin" },
        { id: 2, email: "usuario@example.com", password: hash, rol: "usuario" },
        { id: 3, email: "anterior@example.com", password: hash },
    ];
    const product = {
        id: 1,
        nombre: "Original",
        categoria: "Pruebas",
        precio: 100,
    };
    const api = await crearApiDePrueba(t, {
        usuarios,
        productos: [product],
        max: 100,
    });
    const secret = process.env.JWT_SECRET;
    const tokens = {};
    for (const user of usuarios) {
        const login = await api.request("POST", "/api/auth/login", {
            body: { email: user.email, password },
        });
        assert.equal(login.status, 200);
        assert.equal(login.body.data.rol, user.rol ?? "usuario");
        assert.ok(!("password" in login.body.data));
        tokens[user.id] = login.body.token;
    }
    const body = { nombre: "Nuevo", categoria: "Pruebas", precio: 10 };

    await t.test(
        "lectura pública y rechazo de todas las escrituras de usuarios comunes o sin rol",
        async () => {
            assert.equal(
                (await api.request("GET", "/api/productos")).status,
                200,
            );
            assert.equal(
                (await api.request("GET", "/api/productos/1")).status,
                200,
            );
            const before = await readFile(api.productsPath);
            for (const method of ["POST", "PUT", "PATCH", "DELETE"]) {
                const endpoint =
                    method === "POST" ? "/api/productos" : "/api/productos/1";
                assert.equal(
                    (await api.request(method, endpoint, { body })).status,
                    401,
                );
                for (const token of [tokens[2], tokens[3]]) {
                    assert.equal(
                        (await api.request(method, endpoint, { body, token }))
                            .status,
                        403,
                    );
                }
            }
            assert.deepEqual(await readFile(api.productsPath), before);
        },
    );

    await t.test(
        "el registro siempre asigna usuario y rechaza intentos de elegir rol",
        async () => {
            const account = { email: "nuevo@example.com", password };
            const registration = await api.request(
                "POST",
                "/api/auth/register",
                { body: account },
            );
            assert.equal(registration.status, 201);
            assert.equal(registration.body.data.rol, "usuario");
            const concurrent = await Promise.all([
                api.request("POST", "/api/auth/register", {
                    body: { email: "paralelo@example.com", password },
                }),
                api.request("POST", "/api/auth/register", {
                    body: { email: " PARALELO@EXAMPLE.COM ", password },
                }),
            ]);
            assert.deepEqual(
                concurrent.map((result) => result.status).sort(),
                [201, 409],
            );
            const before = await readFile(api.usersPath);
            for (const field of ["rol", "role"]) {
                assert.equal(
                    (
                        await api.request("POST", "/api/auth/register", {
                            body: {
                                ...account,
                                email: "otro@example.com",
                                [field]: "admin",
                            },
                        })
                    ).status,
                    400,
                );
            }
            assert.deepEqual(await readFile(api.usersPath), before);
        },
    );

    await t.test(
        "Bearer válido sin distinguir mayúsculas; otros esquemas y tokens inválidos devuelven 401",
        async () => {
            const created = await api.request("POST", "/api/productos", {
                body,
                authorization: `bEaReR ${tokens[1]}`,
            });
            assert.equal(created.status, 201);
            for (const authorization of [
                `Basic ${tokens[1]}`,
                "Bearer",
                `Bearer ${tokens[1]} extra`,
                "Bearer abc",
                `Otro ${tokens[1]}`,
            ]) {
                const result = await api.request("POST", "/api/productos", {
                    body,
                    authorization,
                });
                assert.equal(result.status, 401);
                assert.equal(result.headers.get("www-authenticate"), "Bearer");
                assert.equal(result.body.status, "error");
            }
            const invalidTokens = [
                jwt.sign({ id: 1 }, secret, { expiresIn: -1 }),
                jwt.sign({ id: 1 }, "otra-clave-diferente-para-la-prueba", {
                    expiresIn: "1h",
                }),
                jwt.sign({ id: 1 }, secret, {
                    expiresIn: "1h",
                    algorithm: "HS384",
                }),
                jwt.sign({ id: 999, rol: "admin" }, secret, {
                    expiresIn: "1h",
                }),
                jwt.sign({ id: "1" }, secret, { expiresIn: "1h" }),
                jwt.sign({ id: 1 }, secret),
            ];
            for (const token of invalidTokens)
                assert.equal(
                    (
                        await api.request("POST", "/api/productos", {
                            body,
                            token,
                        })
                    ).status,
                    401,
                );
            const fakeRole = jwt.sign({ id: 2, rol: "admin" }, secret, {
                expiresIn: "1h",
                jwtid: jwt.decode(tokens[2]).jti,
            });
            assert.equal(
                (
                    await api.request("POST", "/api/productos", {
                        body,
                        token: fakeRole,
                    })
                ).status,
                403,
            );
        },
    );

    await t.test(
        "un administrador puede crear, reemplazar, modificar y eliminar",
        async () => {
            const created = await api.request("POST", "/api/productos", {
                body,
                token: tokens[1],
            });
            assert.equal(created.status, 201);
            const endpoint = `/api/productos/${created.body.data.id}`;
            assert.equal(
                (
                    await api.request("PUT", endpoint, {
                        body: { ...body, precio: 20 },
                        token: tokens[1],
                    })
                ).status,
                200,
            );
            assert.equal(
                (
                    await api.request("PATCH", endpoint, {
                        body: { precio: 30 },
                        token: tokens[1],
                    })
                ).status,
                200,
            );
            assert.equal(
                (await api.request("DELETE", endpoint, { token: tokens[1] }))
                    .status,
                200,
            );
        },
    );

    await t.test(
        "el comando local cambia permisos y el token ya emitido usa el rol actual",
        async () => {
            const command = (...args) =>
                spawnSync(
                    process.execPath,
                    [path.join(api.temp, "scripts/cambiar-rol.js"), ...args],
                    { encoding: "utf8" },
                );
            assert.equal(
                command("--email", " ADMIN@Example.COM ", "--rol", "usuario")
                    .status,
                0,
            );
            assert.equal(
                (
                    await api.request("POST", "/api/productos", {
                        body,
                        token: tokens[1],
                    })
                ).status,
                403,
            );
            assert.equal(
                command("--email", "admin@example.com", "--rol", "admin")
                    .status,
                0,
            );
            assert.equal(
                (
                    await api.request("POST", "/api/productos", {
                        body,
                        token: tokens[1],
                    })
                ).status,
                201,
            );
            const before = await readFile(api.usersPath);
            assert.equal(
                command("--email", "ausente@example.com", "--rol", "admin")
                    .status,
                1,
            );
            assert.equal(
                command("--email", "admin@example.com", "--rol", "superadmin")
                    .status,
                1,
            );
            assert.equal(command("--rol", "admin").status, 1);
            assert.deepEqual(await readFile(api.usersPath), before);
            const duplicated = JSON.parse(before);
            duplicated.push({
                ...duplicated[0],
                id: 999,
                email: " ADMIN@EXAMPLE.COM ",
            });
            await writeFile(api.usersPath, JSON.stringify(duplicated));
            assert.equal(
                command("--email", "admin@example.com", "--rol", "admin")
                    .status,
                1,
            );
            await writeFile(api.usersPath, before);
        },
    );

    await t.test(
        "una falla al leer permisos responde 500 genérico, sin confundirla con un token inválido",
        async (st) => {
            st.mock.method(console, "error", () => {});
            const before = await readFile(api.usersPath);
            try {
                await writeFile(api.usersPath, "JSON interno dañado");
                const result = await api.request("POST", "/api/productos", {
                    body,
                    token: tokens[1],
                });
                assert.equal(result.status, 500);
                assert.deepEqual(result.body, {
                    status: "error",
                    message: "Ocurrió un error interno en el servidor",
                });
            } finally {
                await writeFile(api.usersPath, before);
            }
        },
    );

    await t.test(
        "un usuario eliminado pierde acceso aunque su JWT no haya vencido",
        async () => {
            const users = JSON.parse(await readFile(api.usersPath, "utf8"));
            await writeFile(
                api.usersPath,
                JSON.stringify(users.filter((user) => user.id !== 1)),
            );
            assert.equal(
                (
                    await api.request("POST", "/api/productos", {
                        body,
                        token: tokens[1],
                    })
                ).status,
                401,
            );
        },
    );
});
