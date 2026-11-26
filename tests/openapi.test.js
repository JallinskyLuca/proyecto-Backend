import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import SwaggerParser from "@apidevtools/swagger-parser";
import { crearApiDePrueba } from "./helpers/apiFixture.js";

test("OpenAPI: contrato válido, referencias locales y rutas reales documentadas", async () => {
    const spec = JSON.parse(await readFile(new URL("../public/api-docs/openapi.json", import.meta.url), "utf8"));
    await SwaggerParser.validate(spec, { resolve: { external: false } });
    // Compara con las declaraciones de Express para detectar endpoints nuevos sin documentar.
    const paths = new Set(["GET /"]);
    for (const [file, base] of [
        ["Productos", "/api/productos"], ["Auth", "/api/auth"],
        ["Categorias", "/api/categorias"], ["Configuraciones", "/api/configuraciones"],
    ]) {
        const source = await readFile(new URL(`../src/routes/routes${file}.js`, import.meta.url), "utf8");
        for (const match of source.matchAll(/router\.(get|post|put|patch|delete)\(\s*"([^"]+)"/g)) {
            const route = (base + (match[2] === "/" ? "" : match[2])).replace(/:([a-zA-Z]+)/g, "{$1}");
            paths.add(`${match[1].toUpperCase()} ${route}`);
        }
    }
    const documented = new Set();
    const operationIds = new Set();
    for (const [route, methods] of Object.entries(spec.paths)) {
        for (const [method, operation] of Object.entries(methods)) {
            if (!["get", "post", "put", "patch", "delete"].includes(method)) continue;
            documented.add(`${method.toUpperCase()} ${route}`);
            assert.ok(!operationIds.has(operation.operationId), "operationId único");
            operationIds.add(operation.operationId);
        }
    }
    assert.deepEqual(documented, paths);
});

test("Swagger: HTML, contrato y assets locales disponibles; archivos privados inaccesibles", async (t) => {
    const api = await crearApiDePrueba(t);
    const page = await fetch(`${api.baseUrl}/api/docs/`);
    assert.equal(page.status, 200);
    assert.match(page.headers.get("content-security-policy"), /connect-src 'self'/);
    for (const resource of ["/api/openapi.json", "/api/docs/docs.js", "/api/docs/docs.css", "/api/docs/assets/swagger-ui.css", "/api/docs/assets/swagger-ui-bundle.js"]) {
        const res = await fetch(api.baseUrl + resource);
        assert.equal(res.status, 200, resource);
        await res.arrayBuffer();
    }
    const { body } = await api.request("GET", "/api/openapi.json");
    assert.equal(body.info.title, "GEB Hardware API");
    const initializer = await (await fetch(`${api.baseUrl}/api/docs/docs.js`)).text();
    assert.match(initializer, /validatorUrl: null/);
    assert.match(initializer, /persistAuthorization: false/);
    for (const resource of ["/api/docs/.env", "/api/docs/assets/package.json", "/api/docs/%2e%2e/.env"]) {
        const res = await api.request("GET", resource);
        assert.equal(res.status, 404, resource);
    }
});
