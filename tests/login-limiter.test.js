import test from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import { crearApiDePrueba } from "./helpers/apiFixture.js";

test("login: límite por IP, Retry-After, éxitos y vencimiento de la ventana", async (t) => {
    const credentials = {
        email: "login@example.com",
        password: "ClaveDePrueba123!",
    };
    const api = await crearApiDePrueba(t, {
        usuarios: [
            {
                id: 1,
                ...credentials,
                password: bcrypt.hashSync(credentials.password, 10),
            },
        ],
        max: 2,
        windowMs: 60000,
    });
    t.mock.timers.enable({ apis: ["Date"], now: Date.now() });

    // Más logins correctos que el límite permitido: no deben consumir la cuota final.
    for (let index = 0; index < 4; index++) {
        assert.equal(
            (
                await api.request("POST", "/api/auth/login", {
                    body: credentials,
                })
            ).status,
            200,
        );
    }
    const invalid = {
        email: "inexistente@example.com",
        password: "incorrecta",
    };
    for (let index = 0; index < 2; index++) {
        const result = await api.request("POST", "/api/auth/login", {
            body: invalid,
        });
        assert.equal(result.status, 401);
        assert.ok(result.headers.has("ratelimit"));
    }
    const blocked = await api.request("POST", "/api/auth/login", {
        body: credentials,
    });
    assert.equal(blocked.status, 429);
    assert.equal(blocked.body.status, "error");
    assert.ok(Number(blocked.headers.get("retry-after")) > 0);

    // La cabecera elegida por el cliente no cambia la IP del socket local.
    const spoofed = await api.request("POST", "/api/auth/login", {
        body: invalid,
        headers: { "X-Forwarded-For": "203.0.113.99" },
    });
    assert.equal(spoofed.status, 429);
    assert.equal((await api.request("GET", "/api/productos")).status, 200);

    t.mock.timers.tick(60001);
    const current = await api.request("POST", "/api/auth/login", {
        body: credentials,
    });
    assert.equal(current.status, 200);
    for (let index = 0; index < 2; index++)
        assert.equal(
            (
                await api.request("POST", "/api/auth/password", {
                    token: current.body.token,
                    body: {
                        passwordActual: "Incorrecta123!",
                        passwordNueva: "NuevaDePrueba123!",
                    },
                })
            ).status,
            400,
        );
    assert.equal(
        (
            await api.request("POST", "/api/auth/password", {
                token: current.body.token,
                body: {
                    passwordActual: credentials.password,
                    passwordNueva: "NuevaDePrueba123!",
                },
            })
        ).status,
        429,
    );
    assert.equal(
        (await api.request("POST", "/api/auth/login", { body: credentials }))
            .status,
        429,
    );
});
