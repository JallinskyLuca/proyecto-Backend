import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, cp, writeFile, rm, readFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import jwt from "jsonwebtoken";
import { spawnSync } from "node:child_process";

test("API: arranque, registro, login y cambio de clave JWT con datos aislados", async (t) => {
    const root = fileURLToPath(new URL("../", import.meta.url));
    const temp = await mkdtemp(path.join(root, ".test-tmp-"));
    assert.equal(path.dirname(temp), path.resolve(root));
    const previousSecret = process.env.JWT_SECRET;
    const previousPort = process.env.PORT;
    const previousStorage = process.env.STORAGE_DRIVER;
    const previousJsonDir = process.env.JSON_DATA_DIR;
    process.env.JSON_DATA_DIR = path.join(temp, "src/data");
    process.env.STORAGE_DRIVER = "json";
    process.env.JWT_SECRET =
        "clave-de-pruebas-aleatoria-independiente-1234567890";
    delete process.env.PORT;
    let server;

    t.after(async () => {
        if (server)
            await new Promise((resolve, reject) =>
                server.close((error) => (error ? reject(error) : resolve())),
            );
        if (previousSecret === undefined) delete process.env.JWT_SECRET;
        else process.env.JWT_SECRET = previousSecret;
        if (previousPort === undefined) delete process.env.PORT;
        else process.env.PORT = previousPort;
        if (previousStorage === undefined) delete process.env.STORAGE_DRIVER;
        else process.env.STORAGE_DRIVER = previousStorage;
        if (previousJsonDir === undefined) delete process.env.JSON_DATA_DIR;
        else process.env.JSON_DATA_DIR = previousJsonDir;
        await rm(temp, { recursive: true, force: true });
    });

    const originalProducts = await readFile(
        path.join(root, "src/data/productos.json"),
    );
    const originalUsers = await readFile(
        path.join(root, "src/data/usuarios.json"),
    );
    await cp(path.join(root, "src"), path.join(temp, "src"), {
        recursive: true,
    });
    await cp(path.join(root, "scripts"), path.join(temp, "scripts"), {
        recursive: true,
    });
    await writeFile(path.join(temp, "src/data/productos.json"), "[]");
    await writeFile(path.join(temp, "src/data/usuarios.json"), "[]");
    const { default: app } = await import(
        pathToFileURL(path.join(temp, "src/app.js"))
    );
    server = await new Promise((resolve, reject) => {
        const instance = app.listen(0, "127.0.0.1", () => resolve(instance));
        instance.once("error", reject);
    });
    const baseUrl = `http://127.0.0.1:${server.address().port}`;
    const request = (method, url, body, token) =>
        fetch(baseUrl + url, {
            method,
            headers: {
                "Content-Type": "application/json",
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
            ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        });

    const health = await request("GET", "/");
    assert.equal(health.status, 200);
    assert.equal((await health.json()).status, "success");
    const list = await request("GET", "/api/productos");
    assert.equal(list.status, 200);
    assert.deepEqual((await list.json()).data, []);
    const missing = await request("GET", "/ruta-inexistente");
    assert.equal(missing.status, 404);

    const credentials = {
        email: "test@example.com",
        password: "ClaveParaPruebas123!",
    };
    const registration = await request(
        "POST",
        "/api/auth/register",
        credentials,
    );
    assert.equal(registration.status, 201);
    assert.ok(!("password" in (await registration.json()).data));
    const login = await request("POST", "/api/auth/login", credentials);
    assert.equal(login.status, 200);
    const { token } = await login.json();
    assert.equal(
        jwt.verify(token, process.env.JWT_SECRET).email,
        credentials.email,
    );

    const product = {
        nombre: "Producto de prueba",
        categoria: "Pruebas",
        precio: 100,
    };
    const unauthorized = await request("POST", "/api/productos", product);
    assert.equal(unauthorized.status, 401);
    await unauthorized.json();
    const wrongToken = jwt.sign(
        { id: 999 },
        "clave-distinta-a-la-configurada",
        { expiresIn: "1h" },
    );
    const rejected = await request(
        "POST",
        "/api/productos",
        product,
        wrongToken,
    );
    assert.equal(rejected.status, 401);
    await rejected.json();
    const forbidden = await request("POST", "/api/productos", product, token);
    assert.equal(forbidden.status, 403);
    await forbidden.json();
    const promotion = spawnSync(
        process.execPath,
        [
            path.join(temp, "scripts/cambiar-rol.js"),
            "--email",
            credentials.email,
            "--rol",
            "admin",
        ],
        { encoding: "utf8" },
    );
    assert.equal(promotion.status, 0, promotion.stderr);
    const created = await request("POST", "/api/productos", product, token);
    assert.equal(created.status, 201);
    assert.equal((await created.json()).data.nombre, product.nombre);
    assert.deepEqual(
        await readFile(path.join(root, "src/data/productos.json")),
        originalProducts,
    );
    assert.deepEqual(
        await readFile(path.join(root, "src/data/usuarios.json")),
        originalUsers,
    );
});
