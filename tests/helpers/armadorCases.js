import assert from "node:assert/strict";
const cpu = { tipo: "procesador", socket: "AM4", demostracion: true };
const mb = {
    tipo: "motherboard",
    socket: "AM4",
    tipoMemoria: "DDR4",
    formatoMemoria: "DIMM",
    ranurasMemoria: 2,
    memoriaMaxGb: 64,
    demostracion: true,
};
const ram = {
    tipo: "memoria",
    tipoMemoria: "DDR4",
    formatoMemoria: "DIMM",
    capacidadGb: 32,
    modulos: 2,
    demostracion: true,
};
export async function comprobarArmador(t, api, { email, password }) {
    const token = (
        await api.request("POST", "/api/auth/login", {
            body: { email, password },
        })
    ).body.token;
    assert.ok(token);
    const productos = {};
    for (const [key, ficha, precio] of [
        ["cpu", cpu, 0.1],
        ["mb", mb, 0.2],
        ["ram", ram, 0.3],
        ["cpu5", { ...cpu, socket: "AM5" }, 50],
        [
            "mb5",
            {
                ...mb,
                socket: "AM5",
                tipoMemoria: "DDR5",
                ranurasMemoria: 4,
                memoriaMaxGb: 128,
            },
            60,
        ],
        ["ram5", { ...ram, tipoMemoria: "DDR5" }, 70],
        ["sodimm", { ...ram, formatoMemoria: "SO-DIMM" }, 80],
        ["mouse", null, 10],
        ["inactivo", cpu, 20],
    ]) {
        const response = await api.request("POST", "/api/productos", {
            token,
            body: {
                nombre: `Armador test ${key}`,
                sku: `TEST-ARM-${key.toUpperCase()}`,
                categoria: "Armador de prueba",
                precio,
                especificaciones: ficha,
            },
        });
        assert.equal(response.status, 201);
        productos[key] = response.body.data;
    }
    for (const key of ["cpu", "mb", "ram"])
        assert.equal(
            (
                await api.request(
                    "POST",
                    `/api/productos/${productos[key].id}/movimientos`,
                    {
                        token,
                        body: {
                            tipo: "entrada",
                            cantidad: key === "ram" ? 2 : 1,
                            motivo: "Existencias ficticias del armador",
                        },
                    },
                )
            ).status,
            201,
        );
    await api.request("DELETE", `/api/productos/${productos.inactivo.id}`, {
        token,
    });
    const seleccion = {
        procesadorId: productos.cpu.id,
        motherboardId: productos.mb.id,
        memoriaId: productos.ram.id,
    };
    const validar = (body) =>
        api.request("POST", "/api/configuraciones/validar", { body });
    await t.test(
        "opciones públicas: solo fichas activas, grupos y precio decimal como texto",
        async () => {
            const r = await api.request("GET", "/api/configuraciones/opciones");
            assert.equal(r.status, 200);
            assert.equal(r.headers.get("cache-control"), "no-store");
            assert.ok(
                r.body.data.procesadores.some(
                    (p) => p.id === productos.cpu.id && p.precio === "0.10",
                ),
            );
            const ids = ["procesadores", "motherboards", "memorias"].flatMap(
                (key) => r.body.data[key].map((p) => p.id),
            );
            assert.ok(
                !ids.includes(productos.mouse.id) &&
                    !ids.includes(productos.inactivo.id),
            );
            assert.ok(
                r.body.data.procesadores.some(
                    (p) => p.id === productos.cpu5.id && p.stock === 0,
                ),
            );
            assert.equal(
                (
                    await api.request(
                        "GET",
                        "/api/configuraciones/opciones?limite=1",
                    )
                ).status,
                400,
            );
        },
    );
    await t.test(
        "combinación básica válida: total exacto, kits y capacidad, sin mutar stock",
        async () => {
            const before = (
                await api.request("GET", `/api/productos/${productos.ram.id}`)
            ).body.data;
            const r = await validar(seleccion);
            assert.equal(r.status, 200);
            assert.equal(r.body.data.compatible, true);
            assert.equal(r.body.data.disponible, true);
            assert.equal(r.body.data.total, "0.60");
            assert.equal(r.body.data.capacidadMemoriaGb, 32);
            assert.deepEqual(r.body.data.errores, []);
            assert.ok(
                r.body.data.advertencias.some(
                    (a) => a.codigo === "DATOS_DEMOSTRACION",
                ),
            );
            assert.ok(
                r.body.data.advertencias.some(
                    (a) => a.codigo === "ALCANCE_BASICO",
                ),
            );
            assert.equal(
                r.body.data.componentes.find((p) => p.tipo === "memoria")
                    .cantidad,
                1,
            );
            assert.deepEqual(
                (await api.request("GET", `/api/productos/${productos.ram.id}`))
                    .body.data,
                before,
            );
        },
    );
    await t.test(
        "socket, generación/formato de RAM y tipo de componente se verifican en backend",
        async () => {
            for (const [body, codigo] of [
                [
                    { ...seleccion, procesadorId: productos.cpu5.id },
                    "SOCKET_INCOMPATIBLE",
                ],
                [
                    { ...seleccion, memoriaId: productos.ram5.id },
                    "MEMORIA_INCOMPATIBLE",
                ],
                [
                    { ...seleccion, memoriaId: productos.sodimm.id },
                    "FORMATO_INCOMPATIBLE",
                ],
                [
                    { ...seleccion, procesadorId: productos.mouse.id },
                    "FICHA_FALTANTE",
                ],
                [
                    {
                        ...seleccion,
                        procesadorId: productos.ram.id,
                        memoriaId: productos.ram5.id,
                    },
                    "TIPO_INCORRECTO",
                ],
            ]) {
                const r = await validar(body);
                assert.equal(r.status, 200);
                assert.equal(r.body.data.compatible, false);
                assert.ok(
                    r.body.data.errores.some((e) => e.codigo === codigo),
                    codigo,
                );
            }
        },
    );
    await t.test(
        "kits múltiples respetan ranuras/capacidad y disponibilidad independiente",
        async () => {
            const r = await validar({ ...seleccion, cantidadMemorias: 3 });
            assert.equal(r.status, 200);
            assert.equal(r.body.data.total, "1.20");
            assert.equal(r.body.data.capacidadMemoriaGb, 96);
            assert.ok(
                r.body.data.errores.some(
                    (e) => e.codigo === "RANURAS_INSUFICIENTES",
                ),
            );
            assert.ok(
                r.body.data.errores.some(
                    (e) => e.codigo === "CAPACIDAD_EXCEDIDA",
                ),
            );
            assert.equal(r.body.data.disponible, false);
            const compatible = await validar({
                procesadorId: productos.cpu5.id,
                motherboardId: productos.mb5.id,
                memoriaId: productos.ram5.id,
            });
            assert.equal(compatible.body.data.compatible, true);
            assert.equal(compatible.body.data.disponible, false);
        },
    );
    await t.test(
        "payload estricto: precios inyectados, IDs y cantidades inválidos; inactivos no se filtran",
        async () => {
            for (const body of [
                null,
                [],
                {},
                { ...seleccion, total: 0 },
                { ...seleccion, precio: 1 },
                { ...seleccion, procesadorId: "1" },
                { ...seleccion, procesadorId: 0 },
                { ...seleccion, memoriaId: productos.cpu.id },
                { ...seleccion, cantidadMemorias: 0 },
                { ...seleccion, cantidadMemorias: 9 },
                { ...seleccion, cantidadMemorias: "2" },
                { ...seleccion, cantidadMemorias: null },
            ])
                assert.equal(
                    (await validar(body)).status,
                    400,
                    JSON.stringify(body),
                );
            for (const id of [99999999, productos.inactivo.id])
                assert.equal(
                    (await validar({ ...seleccion, procesadorId: id })).status,
                    404,
                );
        },
    );
    await t.test(
        "solo admin edita fichas; PATCH de ficha completo/retirada y errores no sobrescriben datos",
        async () => {
            const url = `/api/productos/${productos.cpu.id}`;
            assert.equal(
                (
                    await api.request("PATCH", url, {
                        body: { especificaciones: cpu },
                    })
                ).status,
                401,
            );
            const invalidas = [
                {},
                [],
                { tipo: "procesador" },
                { tipo: { toString: null } },
                { ...cpu, capacidadGb: 16 },
                { ...cpu, socket: "" },
                { ...mb, ranurasMemoria: 0 },
                { ...ram, modulos: 3 },
                { ...ram, formatoMemoria: "OTRO" },
                { ...ram, tipoMemoria: "DDR3" },
                { ...cpu, demostracion: "true" },
            ];
            const before = (await api.request("GET", url)).body.data;
            for (const ficha of invalidas)
                assert.equal(
                    (
                        await api.request("PATCH", url, {
                            token,
                            body: { especificaciones: ficha },
                        })
                    ).status,
                    400,
                );
            assert.deepEqual((await api.request("GET", url)).body.data, before);
            assert.equal(
                (
                    await api.request("PATCH", url, {
                        token,
                        body: { especificaciones: { ...cpu, socket: "am5" } },
                    })
                ).body.data.especificaciones.socket,
                "AM5",
            );
            assert.equal(
                (await validar(seleccion)).body.data.compatible,
                false,
            );
            assert.equal(
                (
                    await api.request("PATCH", url, {
                        token,
                        body: { especificaciones: null },
                    })
                ).body.data.especificaciones,
                null,
            );
            assert.ok(
                (await validar(seleccion)).body.data.errores.some(
                    (e) => e.codigo === "FICHA_FALTANTE",
                ),
            );
            await api.request("PATCH", url, {
                token,
                body: { especificaciones: cpu },
            });
        },
    );
    await t.test(
        "cotización usa precios actuales, redondeo por unidad y totales fuera del entero seguro",
        async () => {
            for (const [key, precio] of [
                ["cpu", 0.105],
                ["mb", 0.205],
                ["ram", 0.305],
            ])
                assert.equal(
                    (
                        await api.request(
                            "PATCH",
                            `/api/productos/${productos[key].id}`,
                            { token, body: { precio } },
                        )
                    ).status,
                    200,
                );
            assert.equal((await validar(seleccion)).body.data.total, "0.63");
            for (const key of ["cpu", "mb", "ram"])
                await api.request(
                    "PATCH",
                    `/api/productos/${productos[key].id}`,
                    { token, body: { precio: Number.MAX_SAFE_INTEGER } },
                );
            assert.equal(
                (await validar({ ...seleccion, cantidadMemorias: 8 })).body.data
                    .total,
                `${BigInt(Number.MAX_SAFE_INTEGER) * 10n}.00`,
            );
            await api.request("PATCH", `/api/productos/${productos.cpu.id}`, {
                token,
                body: { precio: 0.001 },
            });
            assert.equal((await validar(seleccion)).status, 409);
            for (const [key, precio] of [
                ["cpu", 0.1],
                ["mb", 0.2],
                ["ram", 0.3],
            ])
                await api.request(
                    "PATCH",
                    `/api/productos/${productos[key].id}`,
                    { token, body: { precio } },
                );
        },
    );
    return productos;
}
