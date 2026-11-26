import test from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import { crearApiDePrueba } from "./helpers/apiFixture.js";

test("frontend: página, recursos locales y aislamiento de archivos privados", async (t) => {
    const api = await crearApiDePrueba(t);
    const page = await fetch(`${api.baseUrl}/catalogo/`);
    assert.equal(page.status, 200);
    assert.match(page.headers.get("content-type"), /text\/html/);
    assert.match(
        page.headers.get("content-security-policy"),
        /script-src 'self'/,
    );
    const html = await page.text();
    assert.match(html, /lang="es-AR"/);
    assert.match(html, /GEB HARDWARE/);
    assert.match(html, /Crear cuenta/);
    assert.match(html, /Agregar producto/);
    for (const file of [
        "styles.css",
        "app.js",
        "gestion.js",
        "armador.js",
        "fichas.js",
        "ui.js",
        "api.js",
        "assets/hero.svg",
        "assets/teclado.svg",
        "assets/almacenamiento.svg",
        "assets/multimetro.svg",
        "assets/branding/favicon-geb.png",
        "assets/branding/logo-geb-original.png",
        "assets/fonts/manrope-latin.woff2",
    ]) {
        const asset = await fetch(`${api.baseUrl}/catalogo/${file}`);
        assert.equal(asset.status, 200, file);
        await asset.arrayBuffer();
    }
    for (const path of [
        "/catalogo/.env",
        "/catalogo/src/data/usuarios.json",
        "/catalogo/%2e%2e/.env",
    ]) {
        const response = await fetch(api.baseUrl + path);
        assert.equal(response.status, 404, path);
        assert.equal((await response.json()).status, "error");
    }
    const root = await api.request("GET", "/");
    assert.equal(root.body.status, "success");
});

test("sesión del frontend: /auth/me usa el rol actual y no devuelve contraseñas", async (t) => {
    const password = "PruebaFrontend123!";
    const api = await crearApiDePrueba(t, {
        usuarios: [
            {
                id: 1,
                email: "front@example.com",
                password: bcrypt.hashSync(password, 10),
                rol: "admin",
            },
        ],
    });
    assert.equal((await api.request("GET", "/api/auth/me")).status, 401);
    const login = await api.request("POST", "/api/auth/login", {
        body: { email: "front@example.com", password },
    });
    const me = await api.request("GET", "/api/auth/me", {
        token: login.body.token,
    });
    assert.equal(me.status, 200);
    assert.deepEqual(me.body.data, {
        id: 1,
        email: "front@example.com",
        rol: "admin",
    });
    assert.ok(!("password" in me.body.data));
});
