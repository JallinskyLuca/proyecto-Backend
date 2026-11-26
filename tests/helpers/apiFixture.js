import assert from "node:assert/strict";
import { mkdtemp, cp, readFile, writeFile, rm } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import { spawnSync } from "node:child_process";

export async function crearApiDePrueba(
    t,
    {
        usuarios = [],
        productos = [],
        max = 5,
        windowMs = 900000,
        storage = "json",
    } = {},
) {
    const root = path.resolve(
        fileURLToPath(new URL("../../", import.meta.url)),
    );
    const temp = await mkdtemp(path.join(root, ".test-tmp-"));
    assert.equal(path.dirname(temp), root);
    const settings = {
        JWT_SECRET: "clave-exclusiva-de-seguridad-para-tests-1234567890",
        PORT: undefined,
        LOGIN_MAX_ATTEMPTS: String(max),
        LOGIN_WINDOW_MS: String(windowMs),
        STORAGE_DRIVER: storage,
        JSON_DATA_DIR: path.join(temp, "src/data"),
    };
    const previous = Object.fromEntries(
        Object.keys(settings).map((key) => [key, process.env[key]]),
    );
    for (const [key, value] of Object.entries(settings)) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
    }
    const originals = await Promise.all(
        ["productos", "usuarios"].map((name) =>
            readFile(path.join(root, `src/data/${name}.json`)),
        ),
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
            const { cerrarPool } = await import(
                pathToFileURL(path.join(temp, "src/config/pool.js"))
            );
            await cerrarPool();
            const after = await Promise.all(
                ["productos", "usuarios"].map((name) =>
                    readFile(path.join(root, `src/data/${name}.json`)),
                ),
            );
            assert.deepEqual(after, originals);
        } finally {
            for (const [key, value] of Object.entries(previous)) {
                if (value === undefined) delete process.env[key];
                else process.env[key] = value;
            }
            await rm(temp, { recursive: true, force: true });
        }
    });
    await cp(path.join(root, "src"), path.join(temp, "src"), {
        recursive: true,
    });
    await cp(path.join(root, "scripts"), path.join(temp, "scripts"), {
        recursive: true,
    });
    await cp(path.join(root, "database"), path.join(temp, "database"), {
        recursive: true,
    });
    await cp(path.join(root, "public"), path.join(temp, "public"), {
        recursive: true,
    });
    const usersPath = path.join(temp, "src/data/usuarios.json");
    const productsPath = path.join(temp, "src/data/productos.json");
    await writeFile(usersPath, JSON.stringify(usuarios));
    await writeFile(productsPath, JSON.stringify(productos));
    if (storage === "postgres") {
        for (const action of ["migrate", "import-json"]) {
            const result = spawnSync(
                process.execPath,
                [path.join(temp, "scripts/database.js"), action],
                { encoding: "utf8" },
            );
            assert.equal(result.status, 0, result.stderr);
        }
    }
    const { default: app } = await import(
        pathToFileURL(path.join(temp, "src/app.js"))
    );
    server = await new Promise((resolve, reject) => {
        const instance = app.listen(0, "127.0.0.1", () => resolve(instance));
        instance.once("error", reject);
    });
    const baseUrl = `http://127.0.0.1:${server.address().port}`;
    async function request(
        method,
        url,
        { body, token, authorization, headers = {} } = {},
    ) {
        const response = await fetch(baseUrl + url, {
            method,
            headers: {
                "Content-Type": "application/json",
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
                ...(authorization ? { Authorization: authorization } : {}),
                ...headers,
            },
            ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        });
        assert.match(response.headers.get("content-type"), /application\/json/);
        return {
            status: response.status,
            body: await response.json(),
            headers: response.headers,
        };
    }
    return { temp, usersPath, productsPath, baseUrl, request };
}
