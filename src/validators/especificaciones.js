import ApiError from "../utils/ApiError.js";
const campos = {
    procesador: ["socket"],
    motherboard: [
        "socket",
        "tipoMemoria",
        "formatoMemoria",
        "ranurasMemoria",
        "memoriaMaxGb",
    ],
    memoria: ["tipoMemoria", "formatoMemoria", "capacidadGb", "modulos"],
};
export function validarEspecificaciones(body) {
    if (body === null) return null;
    const details = [];
    const error = (field, message) =>
        details.push({ field: `especificaciones.${field}`, message });
    if (!body || typeof body !== "object" || Array.isArray(body))
        throw new ApiError(400, "La ficha técnica no es válida", [
            {
                field: "especificaciones",
                message: "Enviar una ficha técnica o null para quitarla",
            },
        ]);
    const tipo = body.tipo;
    if (typeof tipo !== "string" || !Object.hasOwn(campos, tipo))
        throw new ApiError(400, "La ficha técnica no es válida", [
            {
                field: "especificaciones.tipo",
                message: "Elegí procesador, motherboard o memoria",
            },
        ]);
    const allowed = ["tipo", "demostracion", ...campos[tipo]];
    for (const key of Object.keys(body))
        if (!allowed.includes(key))
            error(key, "Campo no permitido para este tipo de componente");
    const ficha = { tipo, demostracion: body.demostracion ?? true };
    if (
        Object.hasOwn(body, "demostracion") &&
        typeof body.demostracion !== "boolean"
    )
        error("demostracion", "Enviar true o false");
    if (campos[tipo].includes("socket")) {
        const socket =
            typeof body.socket === "string"
                ? body.socket.trim().toUpperCase()
                : "";
        if (!/^[A-Z0-9][A-Z0-9-]{1,19}$/.test(socket))
            error(
                "socket",
                "Escribí un socket de 2 a 20 letras, números o guiones, por ejemplo AM4",
            );
        else ficha.socket = socket;
    }
    for (const [key, values] of [
        ["tipoMemoria", ["DDR4", "DDR5"]],
        ["formatoMemoria", ["DIMM", "SO-DIMM"]],
    ])
        if (campos[tipo].includes(key)) {
            const value =
                typeof body[key] === "string"
                    ? body[key].trim().toUpperCase()
                    : "";
            if (!values.includes(value))
                error(key, `Elegí ${values.join(" o ")}`);
            else ficha[key] = value;
        }
    for (const [key, max] of [
        ["ranurasMemoria", 8],
        ["memoriaMaxGb", 2048],
        ["capacidadGb", 2048],
        ["modulos", 8],
    ])
        if (campos[tipo].includes(key)) {
            if (
                !Number.isInteger(body[key]) ||
                body[key] < 1 ||
                body[key] > max
            )
                error(key, `Enviar un entero entre 1 y ${max}`);
            else ficha[key] = body[key];
        }
    if (
        tipo === "memoria" &&
        Number.isInteger(ficha.modulos) &&
        Number.isInteger(ficha.capacidadGb) &&
        (ficha.capacidadGb < ficha.modulos ||
            ficha.capacidadGb % ficha.modulos !== 0)
    )
        error(
            "capacidadGb",
            "La capacidad del kit debe dividirse en módulos de igual capacidad",
        );
    if (details.length)
        throw new ApiError(400, "La ficha técnica no es válida", details);
    return ficha;
}

export function validarSeleccion(body) {
    const fields = [
        "procesadorId",
        "motherboardId",
        "memoriaId",
        "cantidadMemorias",
    ];
    if (!body || typeof body !== "object" || Array.isArray(body))
        throw new ApiError(400, "La selección no es válida", [
            {
                field: "body",
                message: "Enviar los IDs del procesador, motherboard y memoria",
            },
        ]);
    const details = [],
        result = {};
    for (const key of Object.keys(body))
        if (!fields.includes(key))
            details.push({
                field: key,
                message:
                    "Campo no permitido; los precios y el total se consultan en el servidor",
            });
    for (const key of fields.slice(0, 3)) {
        if (!Number.isSafeInteger(body[key]) || body[key] < 1)
            details.push({
                field: key,
                message: "Elegí un ID numérico entero positivo",
            });
        else result[key] = body[key];
    }
    result.cantidadMemorias = body.cantidadMemorias ?? 1;
    if (
        Object.hasOwn(body, "cantidadMemorias") &&
        (!Number.isInteger(body.cantidadMemorias) ||
            body.cantidadMemorias < 1 ||
            body.cantidadMemorias > 8)
    )
        details.push({
            field: "cantidadMemorias",
            message: "Elegí entre 1 y 8 unidades del producto de memoria",
        });
    if (
        Object.keys(result).length === 4 &&
        new Set([result.procesadorId, result.motherboardId, result.memoriaId])
            .size !== 3
    )
        details.push({
            field: "memoriaId",
            message: "Elegí tres productos distintos",
        });
    if (details.length)
        throw new ApiError(400, "La selección no es válida", details);
    return result;
}
