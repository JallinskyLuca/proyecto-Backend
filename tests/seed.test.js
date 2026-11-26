import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { crearApiDePrueba } from "./helpers/apiFixture.js";
test("catálogo de demostración JSON: al menos 25 productos, repetible y sin cuentas", async (t) => {
    const api = await crearApiDePrueba(t);
    const command = () =>
        spawnSync(process.execPath, [path.join(api.temp, "scripts/seed.js")], {
            encoding: "utf8",
        });
    assert.equal(command().status, 0);
    const first = (await api.request("GET", "/api/productos?limite=100")).body
        .data;
    assert.equal(first.length, 25);
    assert.equal(new Set(first.map((x) => x.sku)).size, 25);
    assert.ok(
        first.every(
            (x) => x.stock === 0 && x.descripcion && x.marca && x.categoriaId,
        ),
    );
    assert.equal(command().status, 0);
    assert.deepEqual(
        (await api.request("GET", "/api/productos?limite=100")).body.data,
        first,
    );
});

test("semilla del armador JSON: seis fichas de demostración, repetible y sin inventar stock", async (t) => {
    const api = await crearApiDePrueba(t);
    const command = () =>
        spawnSync(
            process.execPath,
            [path.join(api.temp, "scripts/seed-armador.js")],
            { encoding: "utf8" },
        );
    const firstRun = command();
    assert.equal(firstRun.status, 0, firstRun.stderr);
    const first = (await api.request("GET", "/api/productos?limite=100")).body
        .data;
    assert.equal(first.length, 6);
    assert.ok(
        first.every((p) => p.stock === 0 && p.especificaciones.demostracion),
    );
    const opciones = (await api.request("GET", "/api/configuraciones/opciones"))
        .body.data;
    assert.equal(opciones.procesadores.length, 2);
    assert.equal(opciones.motherboards.length, 2);
    assert.equal(opciones.memorias.length, 2);
    assert.equal(command().status, 0);
    assert.deepEqual(
        (await api.request("GET", "/api/productos?limite=100")).body.data,
        first,
    );
});
