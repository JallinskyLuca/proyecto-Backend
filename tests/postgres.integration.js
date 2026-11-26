import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import path from "node:path";
import pg from "pg";
import bcrypt from "bcryptjs";
import { obtenerConfiguracionPostgres } from "../src/config/database.js";
import { crearApiDePrueba } from "./helpers/apiFixture.js";
import {
    productosCatalogo,
    comprobarConsultaCatalogo,
} from "./helpers/catalogCases.js";
import { resolverCategoria } from "../src/repositories/postgres/catalogoSql.js";
import { comprobarGestion } from "./helpers/gestionCases.js";
import { comprobarArmador } from "./helpers/armadorCases.js";

// Se ejecuta explícitamente con npm run test:postgres; nunca usa las tablas de tienda_backend.
test("PostgreSQL real: migraciones, importación y API en una base temporal", async (t) => {
    const database = `backend_test_${randomUUID().replaceAll("-", "")}`;
    assert.match(database, /^backend_test_[a-f0-9]{32}$/);
    const admin = new pg.Pool({
        ...obtenerConfiguracionPostgres(),
        database: "postgres",
    });
    const previousDatabase = process.env.PGDATABASE;
    const cleanup = [];
    let created = false;
    t.after(async () => {
        try {
            for (const hook of cleanup.reverse()) await hook();
        } finally {
            if (previousDatabase === undefined) delete process.env.PGDATABASE;
            else process.env.PGDATABASE = previousDatabase;
            try {
                // Solo se elimina el nombre generado y validado por esta prueba.
                if (created)
                    await admin.query(
                        `DROP DATABASE "${database}" WITH (FORCE)`,
                    );
            } finally {
                await admin.end();
            }
        }
    });
    await admin.query(`CREATE DATABASE "${database}"`);
    created = true;
    process.env.PGDATABASE = database;
    const password = "PruebaSQL123!";
    const hash = bcrypt.hashSync(password, 10);
    const usuarios = [
        { id: 7, email: " ADMIN@Example.COM ", password: hash, rol: "admin" },
        { id: 12, email: "usuario@example.com", password: hash },
    ];
    const productos = [
        { id: 8, nombre: "  Teclado  ", categoria: "Pruebas", precio: 10.5 },
    ];
    const api = await crearApiDePrueba(
        { after: (fn) => cleanup.push(fn) },
        { usuarios, productos, storage: "postgres", max: 100 },
    );
    const pool = new pg.Pool(obtenerConfiguracionPostgres());
    cleanup.push(() => pool.end());
    const command = (action) =>
        spawnSync(
            process.execPath,
            [path.join(api.temp, "scripts/database.js"), action],
            { encoding: "utf8" },
        );
    let token;

    await t.test(
        "importa IDs y hashes, normaliza textos y asigna usuario a cuentas sin rol",
        async () => {
            const rows = (
                await pool.query("SELECT * FROM usuarios ORDER BY id")
            ).rows;
            assert.equal(rows[0].email, "admin@example.com");
            assert.equal(rows[0].password, hash);
            assert.equal(Number(rows[0].id), 7);
            assert.equal(rows[1].rol, "usuario");
            const list = await api.request("GET", "/api/productos");
            assert.equal(list.body.data.length, 1);
            assert.partialDeepStrictEqual(list.body.data[0], {
                id: 8,
                nombre: "Teclado",
                categoria: "Pruebas",
                precio: 10.5,
            });
            assert.deepEqual(
                JSON.parse(await readFile(api.productsPath, "utf8")),
                productos,
            );
            assert.deepEqual(
                JSON.parse(await readFile(api.usersPath, "utf8")),
                usuarios,
            );
        },
    );

    await t.test(
        "migraciones repetibles y rechazo de modificar una migración ya aplicada",
        async () => {
            assert.equal(command("create").status, 0);
            assert.equal(command("migrate").status, 0);
            const file = path.join(
                api.temp,
                "database/migrations/001_initial.sql",
            );
            const original = await readFile(file);
            try {
                await writeFile(
                    file,
                    Buffer.concat([
                        original,
                        Buffer.from("\n-- cambio de prueba\n"),
                    ]),
                );
                assert.equal(command("migrate").status, 1);
                assert.equal(
                    Number(
                        (
                            await pool.query(
                                "SELECT count(*) FROM schema_migrations",
                            )
                        ).rows[0].count,
                    ),
                    5,
                );
            } finally {
                await writeFile(file, original);
            }
        },
    );

    await t.test(
        "login y roles siguen funcionando; la secuencia continúa después de los IDs importados",
        async () => {
            const login = await api.request("POST", "/api/auth/login", {
                body: { email: " ADMIN@example.com ", password },
            });
            assert.equal(login.status, 200);
            token = login.body.token;
            const user = await api.request("POST", "/api/auth/login", {
                body: { email: "usuario@example.com", password },
            });
            const body = {
                nombre: "Mouse",
                categoria: "Pruebas",
                precio: 99.99,
            };
            assert.equal(
                (
                    await api.request("POST", "/api/productos", {
                        token: user.body.token,
                        body,
                    })
                ).status,
                403,
            );
            const created = await api.request("POST", "/api/productos", {
                token,
                body,
            });
            assert.equal(created.status, 201);
            assert.equal(created.body.data.id, 9);
            assert.equal(created.body.data.precio, 99.99);
            assert.equal(
                (
                    await api.request("PUT", "/api/productos/9", {
                        token,
                        body: { ...body, precio: 50 },
                    })
                ).status,
                200,
            );
            const patched = await api.request("PATCH", "/api/productos/9", {
                token,
                body: { precio: 25 },
            });
            assert.partialDeepStrictEqual(patched.body.data, {
                id: 9,
                ...body,
                precio: 25,
            });
            assert.equal(
                (await api.request("DELETE", "/api/productos/9", { token }))
                    .status,
                200,
            );
            assert.equal(
                (await api.request("GET", "/api/productos/9")).status,
                404,
            );
        },
    );

    await t.test(
        "valores parametrizados y cambios concurrentes de campos diferentes",
        async () => {
            const nombre = "Mouse'); DROP TABLE usuarios; --";
            const created = await api.request("POST", "/api/productos", {
                token,
                body: { nombre, categoria: "Pruebas", precio: 15 },
            });
            assert.equal(created.status, 201);
            assert.equal(created.body.data.nombre, nombre);
            const endpoint = `/api/productos/${created.body.data.id}`;
            const updates = await Promise.all([
                api.request("PATCH", endpoint, { token, body: { precio: 35 } }),
                api.request("PATCH", endpoint, {
                    token,
                    body: { categoria: "Nueva" },
                }),
            ]);
            assert.ok(updates.every((result) => result.status === 200));
            const final = await api.request("GET", endpoint);
            assert.equal(final.body.data.precio, 35);
            assert.equal(final.body.data.categoria, "Nueva");
            assert.equal(
                Number(
                    (await pool.query("SELECT count(*) FROM usuarios")).rows[0]
                        .count,
                ),
                2,
            );
        },
    );

    await t.test(
        "registro concurrente: la restricción única produce un 201 y un 409",
        async () => {
            const body = { email: "concurrente@example.com", password };
            const responses = await Promise.all([
                api.request("POST", "/api/auth/register", { body }),
                api.request("POST", "/api/auth/register", {
                    body: { ...body, email: " CONCURRENTE@EXAMPLE.COM " },
                }),
            ]);
            assert.deepEqual(
                responses.map((row) => row.status).sort(),
                [201, 409],
            );
            const row = (
                await pool.query("SELECT * FROM usuarios WHERE email=$1", [
                    body.email,
                ])
            ).rows[0];
            assert.ok(Number(row.id) > 12);
            assert.notEqual(row.password, password);
            assert.equal(row.rol, "usuario");
        },
    );

    await t.test(
        "el comando de roles actúa sobre PostgreSQL y no reescribe los JSON",
        async () => {
            const before = await readFile(api.usersPath);
            const role = (rol) =>
                spawnSync(
                    process.execPath,
                    [
                        path.join(api.temp, "scripts/cambiar-rol.js"),
                        "--email",
                        "admin@example.com",
                        "--rol",
                        rol,
                    ],
                    { encoding: "utf8" },
                );
            assert.equal(role("usuario").status, 0);
            assert.equal(
                (
                    await api.request("PATCH", "/api/productos/8", {
                        token,
                        body: { precio: 20 },
                    })
                ).status,
                403,
            );
            assert.equal(role("admin").status, 0);
            assert.equal(
                (
                    await api.request("PATCH", "/api/productos/8", {
                        token,
                        body: { precio: 20 },
                    })
                ).status,
                200,
            );
            assert.deepEqual(await readFile(api.usersPath), before);
        },
    );

    await t.test(
        "reimportar en tablas con registros se rechaza sin sobrescribirlos",
        async () => {
            const before = (
                await pool.query("SELECT * FROM productos ORDER BY id")
            ).rows;
            assert.equal(command("import-json").status, 1);
            assert.deepEqual(
                (await pool.query("SELECT * FROM productos ORDER BY id")).rows,
                before,
            );
        },
    );

    const pcs = await comprobarArmador(t, api, {
        email: "admin@example.com",
        password,
    });
    await t.test(
        "armador conserva precisión NUMERIC de PostgreSQL y restricciones de fichas",
        async () => {
            await pool.query("UPDATE productos SET precio=$2 WHERE id=$1", [
                pcs.cpu.id,
                "9007199254740990.015",
            ]);
            const r = await api.request(
                "POST",
                "/api/configuraciones/validar",
                {
                    body: {
                        procesadorId: pcs.cpu.id,
                        motherboardId: pcs.mb.id,
                        memoriaId: pcs.ram.id,
                    },
                },
            );
            assert.equal(r.body.data.total, "9007199254740990.52");
            assert.equal(
                r.body.data.componentes[0].precioUnitario,
                "9007199254740990.02",
            );
            await assert.rejects(
                pool.query(
                    "UPDATE componentes_pc SET tipo='motherboard' WHERE producto_id=$1",
                    [pcs.cpu.id],
                ),
                (e) => e.code === "23514",
            );
            await pool.query("UPDATE productos SET precio=0.1 WHERE id=$1", [
                pcs.cpu.id,
            ]);
        },
    );
    await t.test(
        "semilla SQL del armador repetible y conservación del producto con SKU ya editado",
        async () => {
            const original = (
                await pool.query("SELECT * FROM productos WHERE id=8")
            ).rows[0];
            const seed = () =>
                spawnSync(
                    process.execPath,
                    [path.join(api.temp, "scripts/seed-armador.js")],
                    { encoding: "utf8" },
                );
            const result = seed();
            assert.equal(result.status, 0, result.stderr);
            const rows = (
                    await pool.query("SELECT * FROM productos ORDER BY id")
                ).rows,
                fichas = (
                    await pool.query(
                        "SELECT * FROM componentes_pc ORDER BY producto_id",
                    )
                ).rows;
            assert.ok(
                fichas.some(
                    (f) => f.socket === "AM5" && f.tipo === "procesador",
                ),
            );
            assert.equal(seed().status, 0);
            assert.deepEqual(
                (await pool.query("SELECT * FROM productos ORDER BY id")).rows,
                rows,
            );
            assert.deepEqual(
                (
                    await pool.query(
                        "SELECT * FROM componentes_pc ORDER BY producto_id",
                    )
                ).rows,
                fichas,
            );
            assert.deepEqual(
                (await pool.query("SELECT * FROM productos WHERE id=8"))
                    .rows[0],
                original,
            );
        },
    );
    await comprobarGestion(t, api, { email: "admin@example.com", password });

    await t.test(
        "seed SQL repetible: completa el catálogo sin sobrescribir productos ni cuentas",
        async () => {
            const original = (
                await pool.query(
                    "SELECT id,nombre,precio,activo,stock FROM productos WHERE id=8",
                )
            ).rows[0];
            const users = (
                await pool.query(
                    "SELECT id,email,password,rol FROM usuarios ORDER BY id",
                )
            ).rows;
            const seed = () =>
                spawnSync(
                    process.execPath,
                    [path.join(api.temp, "scripts/seed.js")],
                    { encoding: "utf8" },
                );
            const first = seed();
            assert.equal(first.status, 0, first.stderr);
            const snapshot = (
                await pool.query("SELECT * FROM productos ORDER BY id")
            ).rows;
            assert.ok(snapshot.length >= 25);
            assert.equal(seed().status, 0);
            assert.deepEqual(
                (await pool.query("SELECT * FROM productos ORDER BY id")).rows,
                snapshot,
            );
            assert.deepEqual(
                (
                    await pool.query(
                        "SELECT id,nombre,precio,activo,stock FROM productos WHERE id=8",
                    )
                ).rows[0],
                original,
            );
            assert.deepEqual(
                (
                    await pool.query(
                        "SELECT id,email,password,rol FROM usuarios ORDER BY id",
                    )
                ).rows,
                users,
            );
        },
    );

    await t.test(
        "si falla una inserción, la transacción no deja una importación parcial",
        async () => {
            // Estas tablas pertenecen exclusivamente a la base backend_test_* creada por la prueba.
            await pool.query(
                "TRUNCATE TABLE componentes_pc, movimientos_stock, sesiones, productos, usuarios RESTART IDENTITY",
            );
            await pool.query(
                "ALTER TABLE productos ADD CONSTRAINT prueba_import CHECK (precio < 100)",
            );
            await writeFile(
                api.productsPath,
                JSON.stringify([
                    ...productos,
                    {
                        id: 9,
                        nombre: "Provoca rollback",
                        categoria: "Pruebas",
                        precio: 200,
                    },
                ]),
            );
            assert.equal(command("import-json").status, 1);
            assert.equal(
                Number(
                    (await pool.query("SELECT count(*) FROM productos")).rows[0]
                        .count,
                ),
                0,
            );
            assert.equal(
                Number(
                    (await pool.query("SELECT count(*) FROM usuarios")).rows[0]
                        .count,
                ),
                0,
            );
            await pool.query(
                "ALTER TABLE productos DROP CONSTRAINT prueba_import",
            );
            await writeFile(api.productsPath, JSON.stringify(productos));
            assert.equal(command("import-json").status, 0);
        },
    );

    // Mismo contrato de catálogo en ambos repositorios; solo se reemplaza el dataset de prueba.
    await pool.query(
        "TRUNCATE TABLE componentes_pc, movimientos_stock, productos RESTART IDENTITY",
    );
    await pool.query("DELETE FROM categorias");
    for (const row of productosCatalogo) {
        const categoriaId = await resolverCategoria(pool, row);
        await pool.query(
            "INSERT INTO productos (id,nombre,categoria_id,precio,sku) VALUES ($1,$2,$3,$4,$5)",
            [row.id, row.nombre, categoriaId, row.precio, `GEB-${row.id}`],
        );
    }
    await comprobarConsultaCatalogo(t, api);
});
