import ApiError from "../utils/ApiError.js";

const equivalencias = {
    á: "a",
    é: "e",
    í: "i",
    ó: "o",
    ú: "u",
    ü: "u",
    ñ: "n",
};
export const normalizarTexto = (value) =>
    value
        .normalize("NFC")
        .trim()
        .toLowerCase()
        .replace(/[áéíóúüñ]/g, (letra) => equivalencias[letra]);
export const ORDENES = [
    "id_asc",
    "id_desc",
    "nombre_asc",
    "precio_asc",
    "precio_desc",
];

export function validarConsultaCatalogo(query = {}) {
    const details = [];
    const allowed = [
        "buscar",
        "categoria",
        "precioMin",
        "precioMax",
        "orden",
        "pagina",
        "limite",
        "incluirInactivos",
    ];
    for (const key of Object.keys(query)) {
        if (!allowed.includes(key))
            details.push({
                field: key,
                message: "Parámetro de consulta no permitido",
            });
        else if (typeof query[key] !== "string")
            details.push({
                field: key,
                message: "Enviar un único valor de texto por parámetro",
            });
    }
    const texto = (key, max) => {
        const value = typeof query[key] === "string" ? query[key].trim() : "";
        if (Array.from(value).length > max)
            details.push({
                field: key,
                message: `No debe superar ${max} caracteres`,
            });
        return value;
    };
    const entero = (key, fallback, max) => {
        if (query[key] === undefined) return fallback;
        const number = Number(query[key]);
        if (
            typeof query[key] !== "string" ||
            !/^[1-9]\d*$/.test(query[key]) ||
            !Number.isSafeInteger(number) ||
            number > max
        ) {
            details.push({
                field: key,
                message: `Debe ser un entero entre 1 y ${max}`,
            });
            return fallback;
        }
        return number;
    };
    const precio = (key) => {
        if (query[key] === undefined) return null;
        const number = Number(query[key]);
        if (
            typeof query[key] !== "string" ||
            !/^\d+(?:\.\d+)?$/.test(query[key]) ||
            !Number.isFinite(number) ||
            number > Number.MAX_SAFE_INTEGER
        ) {
            details.push({
                field: key,
                message:
                    "Debe ser un precio numérico mayor o igual a cero, usando punto para los decimales",
            });
            return null;
        }
        return number;
    };
    const buscar = texto("buscar", 100);
    const categoria = normalizarTexto(texto("categoria", 80));
    const precioMin = precio("precioMin");
    const precioMax = precio("precioMax");
    const pagina = entero("pagina", 1, 1000000);
    const limite = entero("limite", 12, 100);
    const orden = query.orden ?? "id_asc";
    if (!ORDENES.includes(orden))
        details.push({
            field: "orden",
            message: `Usar uno de estos valores: ${ORDENES.join(", ")}`,
        });
    if (precioMin !== null && precioMax !== null && precioMin > precioMax)
        details.push({
            field: "precioMax",
            message: "El precio máximo debe ser mayor o igual al mínimo",
        });
    if (
        query.incluirInactivos !== undefined &&
        !["true", "false"].includes(query.incluirInactivos)
    )
        details.push({
            field: "incluirInactivos",
            message: "Usar true o false",
        });
    if (details.length)
        throw new ApiError(400, "Los filtros enviados no son válidos", details);
    return {
        buscar: normalizarTexto(buscar),
        categoria,
        precioMin,
        precioMax,
        pagina,
        limite,
        orden,
        incluirInactivos: query.incluirInactivos === "true",
        offset: (pagina - 1) * limite,
    };
}

export function validarPaginaMovimientos(query = {}) {
    for (const key of Object.keys(query))
        if (!["pagina", "limite"].includes(key))
            throw new ApiError(400, "Parámetro no permitido", [
                { field: key, message: "Usar solo pagina y limite" },
            ]);
    return validarConsultaCatalogo({ limite: "20", ...query });
}
