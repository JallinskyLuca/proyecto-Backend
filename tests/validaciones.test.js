import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, cp, writeFile, rm, readFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import bcrypt from "bcryptjs";

test("API: validación, normalización y errores con datos aislados", async (t) => {
    const root = path.resolve(fileURLToPath(new URL("../", import.meta.url)));
    const temp = await mkdtemp(path.join(root, ".test-tmp-"));
    assert.equal(path.dirname(temp), root);
    const previousSecret = process.env.JWT_SECRET;
    const previousPort = process.env.PORT;
    const previousStorage = process.env.STORAGE_DRIVER;
    const previousJsonDir = process.env.JSON_DATA_DIR;
    process.env.JSON_DATA_DIR = path.join(temp, "src/data");
    process.env.STORAGE_DRIVER = "json";
    const previousMax = process.env.LOGIN_MAX_ATTEMPTS;
    const previousWindow = process.env.LOGIN_WINDOW_MS;
    process.env.JWT_SECRET = "clave-independiente-de-validaciones-1234567890";
    delete process.env.PORT;
    process.env.LOGIN_MAX_ATTEMPTS = "1000";
    process.env.LOGIN_WINDOW_MS = "900000";
    const originalProducts = await readFile(
        path.join(root, "src/data/productos.json"),
    );
    const originalUsers = await readFile(
        path.join(root, "src/data/usuarios.json"),
    );
    let server;

    t.after(async () => {
        try {
            if (server)
                await new Promise((resolve, reject) =>
                    server.close((error) =>
                        error ? reject(error) : resolve(),
                    ),
                );
            assert.deepEqual(
                await readFile(path.join(root, "src/data/productos.json")),
                originalProducts,
            );
            assert.deepEqual(
                await readFile(path.join(root, "src/data/usuarios.json")),
                originalUsers,
            );
        } finally {
            if (previousSecret === undefined) delete process.env.JWT_SECRET;
            else process.env.JWT_SECRET = previousSecret;
            if (previousPort === undefined) delete process.env.PORT;
            else process.env.PORT = previousPort;
            if (previousStorage === undefined)
                delete process.env.STORAGE_DRIVER;
            else process.env.STORAGE_DRIVER = previousStorage;
            if (previousJsonDir === undefined) delete process.env.JSON_DATA_DIR;
            else process.env.JSON_DATA_DIR = previousJsonDir;
            if (previousMax === undefined)
                delete process.env.LOGIN_MAX_ATTEMPTS;
            else process.env.LOGIN_MAX_ATTEMPTS = previousMax;
            if (previousWindow === undefined)
                delete process.env.LOGIN_WINDOW_MS;
            else process.env.LOGIN_WINDOW_MS = previousWindow;
            await rm(temp, { recursive: true, force: true });
        }
    });

    await cp(path.join(root, "src"), path.join(temp, "src"), {
        recursive: true,
    });
    const productsPath = path.join(temp, "src/data/productos.json");
    const usersPath = path.join(temp, "src/data/usuarios.json");
    await writeFile(
        productsPath,
        JSON.stringify([
            { id: 1, nombre: "Teclado", categoria: "Periféricos", precio: 100 },
        ]),
    );
    await writeFile(
        usersPath,
        JSON.stringify([
            {
                id: 1,
                email: " LEGACY@Example.COM ",
                password: bcrypt.hashSync("x", 10),
            },
        ]),
    );
    const { default: app } = await import(
        pathToFileURL(path.join(temp, "src/app.js"))
    );
    server = await new Promise((resolve, reject) => {
        const instance = app.listen(0, "127.0.0.1", () => resolve(instance));
        instance.once("error", reject);
    });
    const baseUrl = `http://127.0.0.1:${server.address().port}`;
    let token;
    const credentials = {
        email: "cliente@example.com",
        password: "Contraseña segura 123!",
    };
    const product = { nombre: "Producto", categoria: "Pruebas", precio: 100 };

    async function request(method, url, body, options = {}) {
        const actualToken = Object.hasOwn(options, "token")
            ? options.token
            : token;
        const response = await fetch(baseUrl + url, {
            method,
            headers: {
                "Content-Type": "application/json",
                ...(actualToken
                    ? { Authorization: `Bearer ${actualToken}` }
                    : {}),
                ...options.headers,
            },
            ...(options.raw !== undefined
                ? { body: options.raw }
                : body === undefined
                  ? {}
                  : { body: JSON.stringify(body) }),
        });
        assert.match(response.headers.get("content-type"), /application\/json/);
        return { status: response.status, body: await response.json() };
    }

    function errorResponse(result, status, field) {
        assert.equal(result.status, status, JSON.stringify(result.body));
        assert.equal(result.body.status, "error");
        assert.equal(typeof result.body.message, "string");
        assert.ok(!("stack" in result.body));
        if (field)
            assert.ok(
                result.body.details?.some((detail) => detail.field === field),
                JSON.stringify(result.body),
            );
    }

    await t.test(
        "email normalizado, duplicados con 409 y login con mayúsculas/espacios",
        async () => {
            const registration = await request("POST", "/api/auth/register", {
                ...credentials,
                email: "  Cliente@Example.COM  ",
            });
            assert.equal(registration.status, 201);
            assert.equal(registration.body.data.email, credentials.email);
            assert.ok(!("password" in registration.body.data));
            for (const email of [
                "cliente@example.com",
                " CLIENTE@EXAMPLE.COM ",
            ]) {
                errorResponse(
                    await request("POST", "/api/auth/register", {
                        ...credentials,
                        email,
                    }),
                    409,
                );
            }
            const login = await request("POST", "/api/auth/login", {
                ...credentials,
                email: " CLIENTE@example.com ",
            });
            assert.equal(login.status, 200);
            token = login.body.token;
            assert.equal(typeof token, "string");
            const persisted = JSON.parse(await readFile(usersPath, "utf8"));
            assert.equal(
                persisted.filter(
                    (user) =>
                        user.email.trim().toLowerCase() === credentials.email,
                ).length,
                1,
            );
            assert.notEqual(persisted[1].password, credentials.password);
            assert.equal(registration.body.data.rol, "usuario");
            // Las validaciones de escrituras se prueban con una cuenta administradora independiente.
            const admin = {
                id: 99,
                email: "admin-validaciones@example.com",
                password: bcrypt.hashSync("AdminDePruebas123!", 10),
                rol: "admin",
            };
            await writeFile(usersPath, JSON.stringify([...persisted, admin]));
            const adminLogin = await request("POST", "/api/auth/login", {
                email: admin.email,
                password: "AdminDePruebas123!",
            });
            assert.equal(adminLogin.status, 200);
            token = adminLogin.body.token;
        },
    );

    await t.test(
        "cuentas anteriores: normaliza al comparar y permite contraseñas antiguas cortas",
        async () => {
            const login = await request("POST", "/api/auth/login", {
                email: "legacy@example.com",
                password: "x",
            });
            assert.equal(login.status, 200);
            errorResponse(
                await request("POST", "/api/auth/register", {
                    ...credentials,
                    email: "legacy@example.com",
                }),
                409,
            );
            const [legacy] = JSON.parse(await readFile(usersPath, "utf8"));
            assert.equal(legacy.email, " LEGACY@Example.COM ");
        },
    );

    await t.test(
        "credenciales inválidas devuelven el mismo 401 sin indicar qué dato falló",
        async () => {
            const wrongPassword = await request("POST", "/api/auth/login", {
                ...credentials,
                password: "incorrecta",
            });
            const missingUser = await request("POST", "/api/auth/login", {
                ...credentials,
                email: "ausente@example.com",
            });
            errorResponse(wrongPassword, 401);
            errorResponse(missingUser, 401);
            assert.deepEqual(wrongPassword.body, missingUser.body);
        },
    );

    await t.test(
        "registro y login rechazan tipos incorrectos y emails con formato inválido",
        async () => {
            const before = await readFile(usersPath);
            for (const endpoint of ["/api/auth/register", "/api/auth/login"]) {
                for (const email of [
                    null,
                    123,
                    {},
                    [],
                    "",
                    "   ",
                    "usuario",
                    "a@@example.com",
                    "a b@example.com",
                    "a@example",
                    "a".repeat(255) + "@example.com",
                ]) {
                    errorResponse(
                        await request("POST", endpoint, {
                            ...credentials,
                            email,
                        }),
                        400,
                        "email",
                    );
                }
                for (const password of [
                    null,
                    123,
                    true,
                    [],
                    {},
                    "",
                    "   ",
                    "x".repeat(73),
                    "á".repeat(37),
                ]) {
                    errorResponse(
                        await request("POST", endpoint, {
                            ...credentials,
                            password,
                        }),
                        400,
                        "password",
                    );
                }
                errorResponse(
                    await request("POST", endpoint, {
                        ...credentials,
                        role: "admin",
                    }),
                    400,
                    "role",
                );
            }
            for (const password of ["1234567", "😀".repeat(4)]) {
                errorResponse(
                    await request("POST", "/api/auth/register", {
                        ...credentials,
                        password,
                    }),
                    400,
                    "password",
                );
            }
            assert.deepEqual(await readFile(usersPath), before);
        },
    );

    await t.test(
        "contraseñas: límites de ocho caracteres/72 bytes y espacios significativos",
        async () => {
            for (const [suffix, password] of [
                ["minima", "12345678"],
                ["maxima", "x".repeat(72)],
                ["unicode", "😀".repeat(18)],
                ["espacios", "  Clave con espacios  "],
            ]) {
                const account = { email: `${suffix}@example.com`, password };
                assert.equal(
                    (await request("POST", "/api/auth/register", account))
                        .status,
                    201,
                );
                assert.equal(
                    (await request("POST", "/api/auth/login", account)).status,
                    200,
                );
                if (suffix === "espacios")
                    errorResponse(
                        await request("POST", "/api/auth/login", {
                            ...account,
                            password: password.trim(),
                        }),
                        401,
                    );
            }
        },
    );

    await t.test(
        "POST/PUT/PATCH rechazan datos inválidos sin modificar productos",
        async () => {
            const before = await readFile(productsPath);
            const invalidFields = [
                ["nombre", null],
                ["nombre", 123],
                ["nombre", []],
                ["nombre", "   "],
                ["nombre", "x".repeat(121)],
                ["categoria", {}],
                ["categoria", false],
                ["categoria", ""],
                ["categoria", "x".repeat(81)],
                ["precio", "abc"],
                ["precio", "100"],
                ["precio", 0],
                ["precio", -1],
                ["precio", null],
                ["precio", true],
                ["precio", []],
                ["precio", {}],
                ["precio", 1e20],
            ];
            for (const method of ["POST", "PUT", "PATCH"]) {
                const url =
                    method === "POST" ? "/api/productos" : "/api/productos/1";
                for (const [field, value] of invalidFields) {
                    errorResponse(
                        await request(method, url, {
                            ...product,
                            [field]: value,
                        }),
                        400,
                        field,
                    );
                }
                errorResponse(
                    await request(method, url, { ...product, id: 100 }),
                    400,
                    "id",
                );
                errorResponse(
                    await request(method, url, undefined, {
                        raw: '{"nombre":"Test","categoria":"Test","precio":1e309}',
                    }),
                    400,
                    "precio",
                );
            }
            assert.deepEqual(await readFile(productsPath), before);
        },
    );

    await t.test(
        "cuerpos incorrectos, campos faltantes y PATCH vacío no generan errores 500",
        async () => {
            const beforeProducts = await readFile(productsPath);
            const beforeUsers = await readFile(usersPath);
            for (const [method, url] of [
                ["POST", "/api/productos"],
                ["PUT", "/api/productos/1"],
                ["PATCH", "/api/productos/1"],
                ["POST", "/api/auth/register"],
                ["POST", "/api/auth/login"],
            ]) {
                for (const body of [undefined, null, [], "texto", 123, {}]) {
                    errorResponse(await request(method, url, body), 400);
                }
            }
            for (const method of ["POST", "PUT"]) {
                for (const field of ["nombre", "categoria", "precio"]) {
                    const incomplete = { ...product };
                    delete incomplete[field];
                    errorResponse(
                        await request(
                            method,
                            method === "POST"
                                ? "/api/productos"
                                : "/api/productos/1",
                            incomplete,
                        ),
                        400,
                        field,
                    );
                }
            }
            errorResponse(
                await request("PATCH", "/api/productos/1", {
                    desconocido: true,
                }),
                400,
                "desconocido",
            );
            errorResponse(
                await request("POST", "/api/productos", undefined, {
                    raw: '{"__proto__":{"admin":true}}',
                }),
                400,
                "__proto__",
            );
            assert.deepEqual(await readFile(productsPath), beforeProducts);
            assert.deepEqual(await readFile(usersPath), beforeUsers);
        },
    );

    await t.test(
        "IDs completos y seguros en GET, PUT, PATCH y DELETE; no se acepta 1abc como 1",
        async () => {
            const before = await readFile(productsPath);
            for (const method of ["GET", "PUT", "PATCH", "DELETE"]) {
                const body = ["PUT", "PATCH"].includes(method)
                    ? product
                    : undefined;
                for (const id of [
                    "1abc",
                    "1.5",
                    "0",
                    "-1",
                    "01",
                    "9007199254740992",
                    "1e2",
                    "%201%20",
                ]) {
                    errorResponse(
                        await request(method, `/api/productos/${id}`, body),
                        400,
                        "id",
                    );
                }
                errorResponse(
                    await request(method, "/api/productos/99999", body),
                    404,
                );
            }
            assert.deepEqual(await readFile(productsPath), before);
        },
    );

    await t.test(
        "POST limpia textos; PATCH conserva campos; PUT reemplaza; DELETE elimina",
        async () => {
            const created = await request("POST", "/api/productos", {
                nombre: "  Mouse  ",
                categoria: "  Pruebas  ",
                precio: 10.5,
            });
            assert.equal(created.status, 201);
            assert.equal(created.body.data.nombre, "Mouse");
            assert.equal(created.body.data.categoria, "Pruebas");
            const { id } = created.body.data;
            const boundary = await request("POST", "/api/productos", {
                nombre: "😀".repeat(120),
                categoria: "á".repeat(80),
                precio: 0.01,
            });
            assert.equal(boundary.status, 201);
            assert.equal(
                (
                    await request(
                        "DELETE",
                        `/api/productos/${boundary.body.data.id}`,
                    )
                ).status,
                200,
            );
            const updated = await request("PATCH", `/api/productos/${id}`, {
                nombre: " Mouse nuevo ",
            });
            assert.equal(updated.status, 200);
            assert.partialDeepStrictEqual(updated.body.data, {
                id,
                nombre: "Mouse nuevo",
                categoria: "Pruebas",
                precio: 10.5,
            });
            const replaced = await request(
                "PUT",
                `/api/productos/${id}`,
                product,
            );
            assert.equal(replaced.status, 200);
            assert.partialDeepStrictEqual(replaced.body.data, {
                id,
                ...product,
            });
            assert.equal(
                (await request("DELETE", `/api/productos/${id}`)).status,
                200,
            );
            assert.equal(
                (await request("GET", `/api/productos/${id}`)).body.data.activo,
                false,
            );
            errorResponse(
                await request("GET", `/api/productos/${id}`, undefined, {
                    token: null,
                }),
                404,
            );
        },
    );

    await t.test(
        "JSON mal formado, cuerpo grande y codificación inválida devuelven errores JSON",
        async () => {
            const malformed = await request(
                "POST",
                "/api/auth/register",
                undefined,
                { raw: '{"password":"dato-privado",' },
            );
            errorResponse(malformed, 400);
            assert.ok(!JSON.stringify(malformed.body).includes("dato-privado"));
            errorResponse(
                await request("POST", "/api/productos", {
                    ...product,
                    nombre: "x".repeat(103000),
                }),
                413,
            );
            errorResponse(
                await request("POST", "/api/auth/register", credentials, {
                    headers: {
                        "Content-Type": "application/json; charset=bogus",
                    },
                }),
                415,
            );
            errorResponse(await request("GET", "/api/productos/%E0%A4%A"), 400);
            errorResponse(await request("GET", "/ruta-inexistente"), 404);
        },
    );

    await t.test(
        "fallas internas al leer JSON responden 500 genérico, sin confundirlas con un JSON HTTP inválido",
        async (st) => {
            st.mock.method(console, "error", () => {});
            for (const [file, method, url, body] of [
                [productsPath, "GET", "/api/productos", undefined],
                [usersPath, "POST", "/api/auth/login", credentials],
            ]) {
                const content = await readFile(file);
                try {
                    await writeFile(
                        file,
                        "contenido-interno-privado que no es JSON",
                    );
                    const result = await request(method, url, body);
                    errorResponse(result, 500);
                    assert.deepEqual(result.body, {
                        status: "error",
                        message: "Ocurrió un error interno en el servidor",
                    });
                    assert.ok(
                        !JSON.stringify(result.body).includes(
                            "contenido-interno-privado",
                        ),
                    );
                } finally {
                    await writeFile(file, content);
                }
            }
        },
    );
});
