import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";

const configUrl = new URL("../src/config/env.js", import.meta.url).href;
const testSecret = "clave-exclusiva-para-pruebas-locales-1234567890";

function loadConfig(values = {}) {
    const env = { ...process.env };
    delete env.JWT_SECRET;
    delete env.PORT;
    delete env.LOGIN_MAX_ATTEMPTS;
    delete env.LOGIN_WINDOW_MS;
    env.STORAGE_DRIVER = "json";
    Object.assign(env, values);

    return spawnSync(
        process.execPath,
        [
            "--input-type=module",
            "-e",
            `const { config } = await import(${JSON.stringify(configUrl)}); console.log(config.port);`,
        ],
        { env, encoding: "utf8" },
    );
}

test("configuración: usa puerto 3000 si PORT no está definido", () => {
    const result = loadConfig({ JWT_SECRET: testSecret });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout.trim(), "3000");
});

test("configuración: valida los límites de intentos y la ventana del login", () => {
    for (const [key, values] of [
        ["LOGIN_MAX_ATTEMPTS", ["", "0", "-1", "1.5", "5abc", "10001"]],
        ["LOGIN_WINDOW_MS", ["", "0", "-1", "1.5", "abc", "2147483648"]],
    ]) {
        for (const value of values) {
            const result = loadConfig({ JWT_SECRET: testSecret, [key]: value });
            assert.notEqual(result.status, 0);
            assert.ok(result.stderr.includes(`${key} debe ser`));
        }
    }
    assert.equal(
        loadConfig({
            JWT_SECRET: testSecret,
            LOGIN_MAX_ATTEMPTS: "3",
            LOGIN_WINDOW_MS: "60000",
        }).status,
        0,
    );
});

test("configuración: permite un puerto personalizado", () => {
    const result = loadConfig({ JWT_SECRET: testSecret, PORT: "3100" });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout.trim(), "3100");
});

test("configuración: rechaza claves ausentes, cortas y con espacios exteriores", () => {
    for (const value of [undefined, "", "clave-corta", ` ${testSecret}`]) {
        const result = loadConfig(
            value === undefined ? {} : { JWT_SECRET: value },
        );
        assert.notEqual(result.status, 0);
        assert.match(result.stderr, /JWT_SECRET es obligatoria/);
        assert.equal(result.stdout, "");
        if (value)
            assert.ok(
                !result.stderr.includes(value),
                "El error no debe mostrar la clave",
            );
    }
});

test("configuración: rechaza puertos vacíos, parciales y fuera de rango", () => {
    for (const PORT of ["", "abc", "3000abc", "0", "-1", "1.5", "65536"]) {
        const result = loadConfig({ JWT_SECRET: testSecret, PORT });
        assert.notEqual(result.status, 0);
        assert.match(result.stderr, /PORT debe ser/);
    }
});
