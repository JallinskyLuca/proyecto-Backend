import assert from "node:assert/strict";
export const productosCatalogo = [
    {
        id: 1,
        nombre: "Teclado Mecánico",
        categoria: "Periféricos",
        precio: 100,
    },
    { id: 2, nombre: "Mouse Gamer", categoria: "Perifericos", precio: 50 },
    {
        id: 3,
        nombre: "AMD Ryzen 5 5600",
        categoria: "Componentes",
        precio: 300,
    },
    {
        id: 4,
        nombre: "Placa Arduino UNO",
        categoria: "Electrónica",
        precio: 200,
    },
    {
        id: 5,
        nombre: "Adaptador 100% USB_A",
        categoria: "Electrónica",
        precio: 100,
    },
    {
        id: 6,
        nombre: "Sensor \\ distancia",
        categoria: "Electrónica",
        precio: 200,
    },
];

export async function comprobarConsultaCatalogo(t, api) {
    await t.test(
        "página predeterminada conserva data y agrega totales",
        async () => {
            const result = await api.request("GET", "/api/productos");
            assert.equal(result.status, 200);
            assert.deepEqual(
                result.body.data.map((row) => row.id),
                [1, 2, 3, 4, 5, 6],
            );
            assert.deepEqual(result.body.paginacion, {
                pagina: 1,
                limite: 12,
                total: 6,
                paginas: 1,
                hayAnterior: false,
                haySiguiente: false,
            });
        },
    );
    await t.test("búsqueda por palabras, mayúsculas y tildes", async () => {
        for (const [buscar, ids] of [
            ["MECANICO", [1]],
            ["amd 5600", [3]],
            ["electrónica", [4, 5, 6]],
            ["no-existe", []],
        ]) {
            const result = await api.request(
                "GET",
                `/api/productos?buscar=${encodeURIComponent(buscar)}`,
            );
            assert.equal(result.status, 200);
            assert.deepEqual(
                result.body.data.map((row) => row.id),
                ids,
            );
            assert.equal(result.body.paginacion.total, ids.length);
        }
    });
    await t.test(
        "categorías equivalentes, precio inclusivo y filtros combinados",
        async () => {
            const category = await api.request(
                "GET",
                "/api/productos?categoria=PERIFERICOS",
            );
            assert.deepEqual(
                category.body.data.map((row) => row.id),
                [1, 2],
            );
            const range = await api.request(
                "GET",
                "/api/productos?precioMin=100&precioMax=200",
            );
            assert.deepEqual(
                range.body.data.map((row) => row.id),
                [1, 4, 5, 6],
            );
            const combined = await api.request(
                "GET",
                "/api/productos?categoria=electronica&buscar=placa&precioMin=100&precioMax=200",
            );
            assert.deepEqual(
                combined.body.data.map((row) => row.id),
                [4],
            );
        },
    );
    await t.test(
        "orden determinista y paginación, incluso fuera del rango",
        async () => {
            const ordered = await api.request(
                "GET",
                "/api/productos?orden=precio_asc&limite=2&pagina=2",
            );
            assert.deepEqual(
                ordered.body.data.map((row) => row.id),
                [5, 4],
            );
            assert.deepEqual(ordered.body.paginacion, {
                pagina: 2,
                limite: 2,
                total: 6,
                paginas: 3,
                hayAnterior: true,
                haySiguiente: true,
            });
            const descending = await api.request(
                "GET",
                "/api/productos?orden=precio_desc",
            );
            assert.deepEqual(
                descending.body.data.map((row) => row.id),
                [3, 4, 6, 1, 5, 2],
            );
            const recent = await api.request(
                "GET",
                "/api/productos?orden=id_desc&limite=1",
            );
            assert.deepEqual(
                recent.body.data.map((row) => row.id),
                [6],
            );
            const names = await api.request(
                "GET",
                "/api/productos?orden=nombre_asc",
            );
            assert.deepEqual(
                names.body.data.map((row) => row.id),
                [5, 3, 2, 4, 6, 1],
            );
            const outside = await api.request(
                "GET",
                "/api/productos?pagina=999&limite=2",
            );
            assert.deepEqual(outside.body.data, []);
            assert.equal(outside.body.paginacion.total, 6);
            const empty = await api.request(
                "GET",
                "/api/productos?buscar=sincoincidencias",
            );
            assert.equal(empty.body.paginacion.paginas, 0);
        },
    );
    await t.test(
        "porcentaje, guion bajo y barra se buscan literalmente",
        async () => {
            for (const [buscar, ids] of [
                ["100%", [5]],
                ["USB_", [5]],
                ["\\", [6]],
                ["'); DROP TABLE usuarios; --", []],
            ]) {
                const response = await api.request(
                    "GET",
                    `/api/productos?buscar=${encodeURIComponent(buscar)}`,
                );
                assert.equal(response.status, 200);
                assert.deepEqual(
                    response.body.data.map((row) => row.id),
                    ids,
                );
            }
        },
    );
    await t.test(
        "metadatos de categorías agrupan variantes con y sin tilde",
        async () => {
            const result = await api.request(
                "GET",
                "/api/productos/categorias",
            );
            assert.equal(result.status, 200);
            assert.deepEqual(
                result.body.data.map(({ valor, cantidad }) => ({
                    valor,
                    cantidad,
                })),
                [
                    { valor: "componentes", cantidad: 1 },
                    { valor: "electronica", cantidad: 3 },
                    { valor: "perifericos", cantidad: 2 },
                ],
            );
        },
    );
    await t.test(
        "consulta inválida, repetida o desconocida devuelve 400 con detalles",
        async () => {
            for (const query of [
                "pagina=0",
                "pagina=1abc",
                "pagina=1000001",
                "limite=0",
                "limite=101",
                "limite=1.5",
                "precioMin=-1",
                "precioMax=abc",
                "precioMax=",
                "precioMin=10&precioMax=1",
                "orden=precio;drop",
                "buscar=a&buscar=b",
                "categoria=a&categoria=b",
                "desconocido=1",
                `buscar=${"a".repeat(101)}`,
            ]) {
                const result = await api.request(
                    "GET",
                    `/api/productos?${query}`,
                );
                assert.equal(result.status, 400, query);
                assert.equal(result.body.status, "error");
                assert.ok(result.body.details.length > 0);
            }
        },
    );
}
