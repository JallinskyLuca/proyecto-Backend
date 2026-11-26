import assert from "node:assert/strict";
import { mkdtemp, cp, writeFile, readFile, rm } from "node:fs/promises";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { randomBytes, randomUUID, createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import path from "node:path";
import pg from "pg";
import { obtenerConfiguracionPostgres } from "../src/config/database.js";

// Instala solo archivos compartibles, sin copiar .env, node_modules, cuentas ni respaldos.
const root = fileURLToPath(new URL("../", import.meta.url));
const database = `backend_release_${randomUUID().replaceAll("-", "")}`;
assert.match(database, /^backend_release_[a-f0-9]{32}$/);
const admin = new pg.Pool({ ...obtenerConfiguracionPostgres(), database: "postgres" });
const npmCli = process.env.npm_execpath;
assert.ok(npmCli, "Ejecutar mediante npm run test:instalacion");
let temp, server, created = false;
const seedFiles = ["src/data/productos.json", "src/data/usuarios.json"];
const fingerprint = async () => Promise.all(seedFiles.map(async file =>
    createHash("sha256").update(await readFile(path.join(root, file))).digest("hex")));
const before = await fingerprint();
let env;
function run(args) {
    return new Promise((resolve, reject) => {
        const child = spawn(process.execPath, [npmCli, ...args], {
            cwd: temp, env, windowsHide: true, stdio: ["ignore", "pipe", "pipe"],
        });
        let output = "";
        for (const stream of [child.stdout, child.stderr]) stream.on("data", chunk => { output += chunk; });
        child.once("error", reject);
        child.once("close", code => code === 0 ? resolve(output) : reject(new Error(`Falló npm ${args.join(" ")} (código ${code}).`)));
    });
}
const pause = () => new Promise(resolve => setTimeout(resolve, 100));
try {
    temp = await mkdtemp(path.join(root, ".test-tmp-entrega-"));
    assert.equal(path.dirname(temp), path.resolve(root));
    for (const file of ["package.json", "package-lock.json", ".env.example", "src", "scripts", "database", "public", "tests"]) {
        await cp(path.join(root, file), path.join(temp, file), { recursive: true });
    }
    env = { ...process.env, PGDATABASE: database, STORAGE_DRIVER: "postgres", JWT_SECRET: randomBytes(32).toString("hex"), SCARF_ANALYTICS: "false" };
    delete env.JSON_DATA_DIR;
    // La contraseña SQL se hereda solo por el entorno; nunca se escribe ni se imprime.
    await writeFile(path.join(temp, ".env"), `STORAGE_DRIVER=postgres\nPGDATABASE=${database}\nJWT_SECRET=${env.JWT_SECRET}\n`);
    console.log("Instalando desde package-lock en una carpeta nueva...");
    await run(["ci", "--no-audit", "--no-fund"]);
    console.log("Dependencias instaladas. Preparando una base temporal...");
    await admin.query(`CREATE DATABASE "${database}"`);
    created = true;
    for (const script of ["db:create", "db:migrate", "db:check", "db:seed", "db:seed:armador", "db:migrate", "db:seed", "db:seed:armador"]) {
        await run(["run", script]);
    }
    await run(["test"]);
    console.log("Instalación, migraciones/semillas repetibles y pruebas generales correctas.");
    const port = await new Promise((resolve, reject) => {
        const probe = createServer();
        probe.once("error", reject);
        probe.listen(0, "127.0.0.1", () => {
            const value = probe.address().port;
            probe.close(error => error ? reject(error) : resolve(value));
        });
    });
    const base = `http://127.0.0.1:${port}`;
    // El mismo punto de entrada que npm start, con .env en la copia limpia.
    server = spawn(process.execPath, ["--env-file=.env", "src/server.js"], {
        cwd: temp, env: { ...env, PORT: String(port) }, windowsHide: true, stdio: "ignore",
    });
    let startError;
    server.once("error", error => { startError = error; });
    let ready = false;
    for (let attempt = 0; attempt < 100; attempt++) {
        if (startError) throw new Error("No se pudo iniciar la API de la copia limpia.");
        if (server.exitCode !== null) throw new Error("La API finalizó antes de estar disponible.");
        try { ready = (await fetch(base, { signal: AbortSignal.timeout(1000) })).ok; } catch {}
        if (ready) break;
        await pause();
    }
    assert.ok(ready, "Arranque del servidor con .env nuevo");
    const request = async (method, url, body, token) => {
        const response = await fetch(base + url, { method, headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
        return { status: response.status, body: await response.json() };
    };
    assert.equal((await fetch(base + "/catalogo/")).status, 200);
    assert.equal((await fetch(base + "/api/docs/")).status, 200);
    assert.equal((await request("GET", "/api/openapi.json")).body.openapi, "3.0.3");
    const catalog = await request("GET", "/api/productos?limite=100");
    assert.equal(catalog.body.paginacion.total, 28);
    assert.ok(catalog.body.data.every(product => product.stock === 0));
    const options = (await request("GET", "/api/configuraciones/opciones")).body.data;
    assert.equal(options.procesadores.length + options.motherboards.length + options.memorias.length, 6);
    const seleccion = {
        procesadorId: options.procesadores.find(p => p.especificaciones.socket === "AM4").id,
        motherboardId: options.motherboards.find(p => p.especificaciones.socket === "AM4").id,
        memoriaId: options.memorias.find(p => p.especificaciones.tipoMemoria === "DDR4").id,
    };
    const cotizacion = await request("POST", "/api/configuraciones/validar", seleccion);
    assert.equal(cotizacion.body.data.compatible, true);
    assert.equal(cotizacion.body.data.disponible, false);
    assert.match(cotizacion.body.data.total, /^\d+\.\d{2}$/);
    const credenciales = { email: "presentacion@example.com", password: "CuentaFicticia123!" };
    assert.equal((await request("POST", "/api/auth/register", credenciales)).status, 201);
    let login = await request("POST", "/api/auth/login", credenciales);
    assert.equal(login.status, 200);
    assert.equal((await request("POST", "/api/productos", { nombre: "Prueba", categoria: "Electrónica", precio: 100 }, login.body.token)).status, 403);
    await run(["run", "user:role", "--", "--email", credenciales.email, "--rol", "admin"]);
    login = await request("POST", "/api/auth/login", credenciales);
    assert.equal(login.body.data.rol, "admin");
    const nuevo = await request("POST", "/api/productos", { nombre: "Multímetro de presentación", categoria: "Electrónica", precio: 100 }, login.body.token);
    assert.equal(nuevo.status, 201);
    const movimiento = await request("POST", `/api/productos/${nuevo.body.data.id}/movimientos`, { tipo: "entrada", cantidad: 5, motivo: "Prueba en base temporal" }, login.body.token);
    assert.equal(movimiento.status, 201);
    assert.equal(movimiento.body.data.producto.stock, 5);
    console.log("Arranque y recorrido HTTP correctos: 28 productos, seis fichas, auth/roles, cotización y stock.");
} finally {
    if (server && server.exitCode === null && server.pid) {
        await new Promise(resolve => { server.once("close", resolve); server.kill(); });
    }
    try {
        if (created) await admin.query(`DROP DATABASE "${database}" WITH (FORCE)`);
    } finally {
        await admin.end();
        if (temp) {
            assert.equal(path.dirname(path.resolve(temp)), path.resolve(root));
            assert.ok(path.basename(temp).startsWith(".test-tmp-entrega-"));
            await rm(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
        }
        assert.deepEqual(await fingerprint(), before, "Datos compartibles originales conservados");
    }
}
console.log("Copia y base temporales eliminadas; archivos de ejemplo originales conservados.");
