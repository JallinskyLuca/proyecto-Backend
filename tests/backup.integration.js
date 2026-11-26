import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { unlink } from "node:fs/promises";
import pg from "pg";
import bcrypt from "bcryptjs";
import { obtenerConfiguracionPostgres } from "../src/config/database.js";
import { crearApiDePrueba } from "./helpers/apiFixture.js";
import { crearRespaldo, restaurarRespaldo } from "../src/database/respaldos.js";
test("respaldo/restauración: conserva datos y crea un destino nuevo sin tocar el original", async (t) => {
    const database = `backend_test_${randomUUID().replaceAll("-", "")}`;
    const admin = new pg.Pool({
        ...obtenerConfiguracionPostgres(),
        database: "postgres",
    });
    const previous = process.env.PGDATABASE,
        hooks = [];
    let created = false,
        restored,
        file;
    t.after(async () => {
        try {
            for (const h of hooks.reverse()) await h();
        } finally {
            if (previous === undefined) delete process.env.PGDATABASE;
            else process.env.PGDATABASE = previous;
            try {
                if (restored) {
                    assert.match(restored, /^restore_[a-f0-9]{32}$/);
                    await admin.query(
                        `DROP DATABASE "${restored}" WITH (FORCE)`,
                    );
                }
                if (created)
                    await admin.query(
                        `DROP DATABASE "${database}" WITH (FORCE)`,
                    );
                if (file) await unlink(file);
            } finally {
                await admin.end();
            }
        }
    });
    await admin.query(`CREATE DATABASE "${database}"`);
    created = true;
    process.env.PGDATABASE = database;
    const credentials = {
        email: "backup@example.test",
        password: "PruebaRespaldo123!",
    };
    const api = await crearApiDePrueba(
        { after: (fn) => hooks.push(fn) },
        {
            storage: "postgres",
            productos: [
                {
                    id: 1,
                    nombre: "Producto de respaldo",
                    categoria: "Pruebas",
                    precio: 15.5,
                },
            ],
            usuarios: [
                {
                    id: 1,
                    ...credentials,
                    password: bcrypt.hashSync(credentials.password, 10),
                    rol: "usuario",
                },
            ],
        },
    );
    const initial = (await api.request("GET", "/api/productos/1")).body.data;
    const token = (
        await api.request("POST", "/api/auth/login", { body: credentials })
    ).body.token;
    file = await crearRespaldo();
    assert.equal(
        (await api.request("POST", "/api/auth/logout", { token })).status,
        200,
    );
    restored = await restaurarRespaldo(file);
    assert.notEqual(restored, database);
    const target = new pg.Pool({
        ...obtenerConfiguracionPostgres(),
        database: restored,
    });
    try {
        const p = (
            await target.query(
                "SELECT id,nombre,precio,sku FROM productos WHERE id=1",
            )
        ).rows[0];
        assert.equal(p.nombre, initial.nombre);
        assert.equal(Number(p.precio), initial.precio);
        assert.equal(p.sku, initial.sku);
        assert.equal(
            Number(
                (await target.query("SELECT count(*) FROM schema_migrations"))
                    .rows[0].count,
            ),
            5,
        );
        assert.equal(
            Number(
                (
                    await target.query(
                        "SELECT count(*) FROM sesiones WHERE revocado_en IS NULL",
                    )
                ).rows[0].count,
            ),
            0,
        );
        assert.equal(
            Number(
                (await target.query("SELECT count(*) FROM sesiones")).rows[0]
                    .count,
            ),
            1,
        );
    } finally {
        await target.end();
    }
    assert.deepEqual(
        (await api.request("GET", "/api/productos/1")).body.data,
        initial,
    );
});
