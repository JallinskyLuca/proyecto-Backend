import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import { randomUUID } from "node:crypto";

export async function comprobarGestion(t, api, { email, password }) {
    let token;
    const login = async (p = password) =>
        api.request("POST", "/api/auth/login", {
            body: { email, password: p },
        });
    token = (await login()).body.token;
    let producto, categoriaId;
    await t.test(
        "categorías relacionadas, duplicados normalizados y renombre propagado",
        async () => {
            const created = await api.request("POST", "/api/categorias", {
                token,
                body: { nombre: "Robótica de prueba" },
            });
            assert.equal(created.status, 201);
            categoriaId = created.body.data.id;
            assert.equal(
                (
                    await api.request("POST", "/api/categorias", {
                        token,
                        body: { nombre: " ROBOTICA DE PRUEBA " },
                    })
                ).status,
                409,
            );
            assert.equal(
                (
                    await api.request("POST", "/api/categorias", {
                        body: { nombre: "Sin permiso" },
                    })
                ).status,
                401,
            );
            const body = {
                nombre: "Módulo de prueba",
                categoriaId,
                precio: 2500,
                marca: "GEB Demo",
                sku: "GEB-TEST-MODULO",
                descripcion: "<script>alert(1)</script> Texto de prueba",
                imagen: "rele",
            };
            const p = await api.request("POST", "/api/productos", {
                token,
                body,
            });
            assert.equal(p.status, 201);
            producto = p.body.data;
            assert.partialDeepStrictEqual(producto, {
                ...body,
                categoria: "Robótica de prueba",
                activo: true,
                stock: 0,
            });
            const renamed = await api.request(
                "PUT",
                `/api/categorias/${categoriaId}`,
                { token, body: { nombre: "Automatización de prueba" } },
            );
            assert.equal(renamed.status, 200);
            assert.equal(
                (await api.request("GET", `/api/productos/${producto.id}`)).body
                    .data.categoria,
                "Automatización de prueba",
            );
            const categories = await api.request("GET", "/api/categorias");
            assert.equal(
                categories.body.data.find((c) => c.id === categoriaId).cantidad,
                1,
            );
            assert.equal(
                (
                    await api.request(
                        "GET",
                        "/api/productos?buscar=GEB-TEST-MODULO",
                    )
                ).body.data[0].id,
                producto.id,
            );
        },
    );
    await t.test(
        "SKU único y validaciones de metadatos, imagen, categoría y stock directo",
        async () => {
            const duplicate = await api.request("POST", "/api/productos", {
                token,
                body: {
                    nombre: "Duplicado",
                    categoriaId,
                    precio: 100,
                    sku: "geb-test-modulo",
                },
            });
            assert.equal(duplicate.status, 409);
            assert.equal(duplicate.body.details[0].field, "sku");
            for (const body of [
                { stock: 999 },
                { categoriaId: 99999999 },
                { categoriaId, categoria: "Otra" },
                { imagen: "https://example.com/a.png" },
                { activo: "false" },
                { sku: "x" },
                { marca: "" },
                { descripcion: "x".repeat(2001) },
            ]) {
                const r = await api.request(
                    "PATCH",
                    `/api/productos/${producto.id}`,
                    { token, body },
                );
                assert.equal(r.status, 400, JSON.stringify(body));
            }
            const current = (
                await api.request("GET", `/api/productos/${producto.id}`)
            ).body.data;
            assert.equal(current.sku, "GEB-TEST-MODULO");
            assert.equal(current.stock, 0);
            assert.equal(current.descripcion, producto.descripcion);
        },
    );
    await t.test(
        "movimientos trazables, rollback y dos salidas simultáneas sin stock negativo",
        async () => {
            const url = `/api/productos/${producto.id}/movimientos`;
            assert.equal((await api.request("GET", url)).status, 401);
            for (const body of [
                { tipo: "entrada", cantidad: 0, motivo: "Prueba" },
                { tipo: "entrada", cantidad: 1.5, motivo: "Prueba" },
                { tipo: "ajuste", cantidad: 1, motivo: "Prueba" },
                { tipo: "entrada", cantidad: 1, motivo: "x" },
            ])
                assert.equal(
                    (await api.request("POST", url, { token, body })).status,
                    400,
                );
            assert.equal(
                (
                    await api.request("POST", url, {
                        token,
                        body: {
                            tipo: "salida",
                            cantidad: 1,
                            motivo: "Sin existencias",
                        },
                    })
                ).status,
                409,
            );
            assert.equal(
                (await api.request("GET", url, { token })).body.paginacion
                    .total,
                0,
            );
            const entrada = await api.request("POST", url, {
                token,
                body: {
                    tipo: "entrada",
                    cantidad: 1,
                    motivo: "Ingreso de prueba",
                },
            });
            assert.equal(entrada.status, 201);
            assert.equal(entrada.body.data.producto.stock, 1);
            assert.equal(entrada.body.data.movimiento.stockAnterior, 0);
            assert.equal(entrada.body.data.movimiento.stockResultante, 1);
            assert.ok(entrada.body.data.movimiento.usuarioId > 0);
            const concurrentes = await Promise.all(
                [1, 2].map(() =>
                    api.request("POST", url, {
                        token,
                        body: {
                            tipo: "salida",
                            cantidad: 1,
                            motivo: "Salida concurrente",
                        },
                    }),
                ),
            );
            assert.deepEqual(
                concurrentes.map((x) => x.status).sort(),
                [201, 409],
            );
            const movimientos = await api.request(
                "GET",
                url + "?limite=1&pagina=1",
                { token },
            );
            assert.equal(movimientos.body.paginacion.total, 2);
            assert.equal(movimientos.body.paginacion.paginas, 2);
            assert.equal(movimientos.body.data[0].stockResultante, 0);
            assert.equal(
                (await api.request("GET", `/api/productos/${producto.id}`)).body
                    .data.stock,
                0,
            );
            assert.equal(
                (await api.request("GET", url + "?limite=101", { token }))
                    .status,
                400,
            );
            assert.equal(
                (await api.request("GET", url + "?buscar=x", { token })).status,
                400,
            );
        },
    );
    await t.test(
        "desactivación reversible conserva stock e historial y protege la consulta de inactivos",
        async () => {
            const endpoint = `/api/productos/${producto.id}`;
            assert.equal(
                (await api.request("DELETE", endpoint, { token })).body.data
                    .activo,
                false,
            );
            assert.equal((await api.request("GET", endpoint)).status, 404);
            assert.equal(
                (await api.request("GET", endpoint, { token })).body.data
                    .activo,
                false,
            );
            assert.equal(
                (
                    await api.request(
                        "GET",
                        "/api/productos?incluirInactivos=true",
                    )
                ).status,
                401,
            );
            const list = await api.request(
                "GET",
                "/api/productos?incluirInactivos=true&buscar=GEB-TEST-MODULO",
                { token },
            );
            assert.equal(list.body.data[0].id, producto.id);
            assert.equal(
                (
                    await api.request("POST", endpoint + "/movimientos", {
                        token,
                        body: {
                            tipo: "entrada",
                            cantidad: 1,
                            motivo: "Producto desactivado",
                        },
                    })
                ).status,
                409,
            );
            assert.equal(
                (
                    await api.request("PATCH", endpoint, {
                        token,
                        body: { activo: true },
                    })
                ).status,
                200,
            );
            assert.equal((await api.request("GET", endpoint)).status, 200);
            assert.equal(
                (await api.request("GET", endpoint + "/movimientos", { token }))
                    .body.paginacion.total,
                2,
            );
        },
    );
    await t.test(
        "usuario común no administra categorías, inventario ni consulta productos inactivos",
        async () => {
            const body = {
                email: `usuario.${randomUUID()}@example.test`,
                password: "UsuarioDePrueba123!",
            };
            assert.equal(
                (await api.request("POST", "/api/auth/register", { body }))
                    .status,
                201,
            );
            const userToken = (
                await api.request("POST", "/api/auth/login", { body })
            ).body.token;
            for (const [method, path, body] of [
                ["POST", "/api/categorias", { nombre: "Prohibida" }],
                [
                    "PUT",
                    `/api/categorias/${categoriaId}`,
                    { nombre: "Prohibida" },
                ],
                ["GET", `/api/productos/${producto.id}/movimientos`],
                [
                    "POST",
                    `/api/productos/${producto.id}/movimientos`,
                    { tipo: "entrada", cantidad: 1, motivo: "Prohibida" },
                ],
                ["GET", "/api/productos?incluirInactivos=true"],
            ])
                assert.equal(
                    (
                        await api.request(method, path, {
                            token: userToken,
                            body,
                        })
                    ).status,
                    403,
                );
        },
    );
    await t.test(
        "logout revoca solo su sesión; cambiar contraseña revoca todas y conserva la cuenta",
        async () => {
            const segunda = (await login()).body.token;
            assert.notEqual(segunda, token);
            const inventado = jwt.sign(
                { id: jwt.decode(token).id },
                process.env.JWT_SECRET,
                { algorithm: "HS256", expiresIn: "1h", jwtid: randomUUID() },
            );
            assert.equal(
                (await api.request("GET", "/api/auth/me", { token: inventado }))
                    .status,
                401,
            );
            assert.equal(
                (await api.request("POST", "/api/auth/logout", { token }))
                    .status,
                200,
            );
            assert.equal(
                (await api.request("GET", "/api/auth/me", { token })).status,
                401,
            );
            assert.equal(
                (await api.request("GET", "/api/auth/me", { token: segunda }))
                    .status,
                200,
            );
            const tercera = (await login()).body.token;
            const before = (
                await api.request("GET", "/api/auth/me", { token: segunda })
            ).body.data;
            for (const body of [
                {
                    passwordActual: "incorrecta",
                    passwordNueva: "NuevaSegura123!",
                },
                { passwordActual: password, passwordNueva: "corta" },
                { passwordActual: password, passwordNueva: password },
            ])
                assert.equal(
                    (
                        await api.request("POST", "/api/auth/password", {
                            token: segunda,
                            body,
                        })
                    ).status,
                    400,
                );
            const nueva = "NuevaSeguraParaPrueba123!";
            assert.equal(
                (
                    await api.request("POST", "/api/auth/password", {
                        token: segunda,
                        body: {
                            passwordActual: password,
                            passwordNueva: nueva,
                        },
                    })
                ).status,
                200,
            );
            for (const invalid of [segunda, tercera])
                assert.equal(
                    (
                        await api.request("GET", "/api/auth/me", {
                            token: invalid,
                        })
                    ).status,
                    401,
                );
            assert.equal((await login()).status, 401);
            const result = await login(nueva);
            assert.equal(result.status, 200);
            assert.deepEqual(result.body.data, before);
        },
    );
}
