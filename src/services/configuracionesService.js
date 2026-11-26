import configuraciones from "../repositories/configuracionesRepository.js";
import {
    validarSeleccion,
    validarEspecificaciones,
} from "../validators/especificaciones.js";
import { aCentavos, importe } from "../utils/importes.js";
import ApiError from "../utils/ApiError.js";
const roles = [
    ["procesador", "procesadorId"],
    ["motherboard", "motherboardId"],
    ["memoria", "memoriaId"],
];
const alcance = "procesador_motherboard_memoria";
function fichaActual(p) {
    try {
        return validarEspecificaciones(p.especificaciones ?? null);
    } catch {
        throw new ApiError(
            409,
            "Una ficha técnica del catálogo necesita revisión",
            [
                {
                    field: "especificaciones",
                    message: `Revisá la ficha del producto #${p.id}`,
                },
            ],
        );
    }
}
function precioActual(p) {
    let cents;
    try {
        cents = aCentavos(p.precio);
    } catch {
        cents = 0n;
    }
    if (cents < 1n)
        throw new ApiError(
            409,
            "Un precio del catálogo no se puede cotizar en centavos",
            [
                {
                    field: "precio",
                    message: `Revisá el precio del producto #${p.id}`,
                },
            ],
        );
    return cents;
}
export async function listarOpciones() {
    const data = { procesadores: [], motherboards: [], memorias: [] };
    const grupos = {
        procesador: "procesadores",
        motherboard: "motherboards",
        memoria: "memorias",
    };
    for (const p of await configuraciones.listarOpciones()) {
        const especificaciones = fichaActual(p);
        if (!especificaciones) continue;
        data[grupos[especificaciones.tipo]].push({
            id: p.id,
            nombre: p.nombre,
            sku: p.sku,
            imagen: p.imagen,
            stock: p.stock,
            precio: importe(precioActual(p)),
            especificaciones,
        });
    }
    return { alcance, moneda: "ARS", ...data };
}
export async function validarConfiguracion(body) {
    const seleccion = validarSeleccion(body);
    // Una sola lectura obtiene precios, fichas, estado y stock de la misma vista SQL.
    const rows = await configuraciones.obtenerSeleccion(
        roles.map(([, key]) => seleccion[key]),
    );
    if (rows.length !== 3 || rows.some((p) => !p.activo))
        throw new ApiError(
            404,
            "Uno de los productos seleccionados no existe o está inactivo",
        );
    const errores = [],
        advertencias = [],
        componentes = [];
    const porTipo = {};
    let total = 0n;
    for (const [tipo, campo] of roles) {
        const p = rows.find((p) => p.id === seleccion[campo]);
        const especificaciones = fichaActual(p),
            cantidad = tipo === "memoria" ? seleccion.cantidadMemorias : 1;
        const precio = precioActual(p),
            subtotal = precio * BigInt(cantidad);
        total += subtotal;
        componentes.push({
            tipo,
            productoId: p.id,
            nombre: p.nombre,
            sku: p.sku,
            imagen: p.imagen,
            cantidad,
            stock: p.stock,
            precioUnitario: importe(precio),
            subtotal: importe(subtotal),
            especificaciones,
        });
        if (!especificaciones)
            errores.push({
                codigo: "FICHA_FALTANTE",
                campo,
                message: `${p.nombre} no tiene ficha técnica para el armador.`,
            });
        else if (especificaciones.tipo !== tipo)
            errores.push({
                codigo: "TIPO_INCORRECTO",
                campo,
                message: `${p.nombre} no está definido como ${tipo}.`,
            });
        else porTipo[tipo] = especificaciones;
        if (p.stock < cantidad)
            advertencias.push({
                codigo: "STOCK_INSUFICIENTE",
                campo,
                message: `${p.nombre}: necesitás ${cantidad} y hay ${p.stock} en stock.`,
            });
    }
    const { procesador: cpu, motherboard: mb, memoria: ram } = porTipo;
    if (cpu && mb && cpu.socket !== mb.socket)
        errores.push({
            codigo: "SOCKET_INCOMPATIBLE",
            campo: "motherboardId",
            message: `El procesador usa ${cpu.socket} y la motherboard usa ${mb.socket}.`,
        });
    if (mb && ram) {
        if (mb.tipoMemoria !== ram.tipoMemoria)
            errores.push({
                codigo: "MEMORIA_INCOMPATIBLE",
                campo: "memoriaId",
                message: `La memoria es ${ram.tipoMemoria} y la motherboard admite ${mb.tipoMemoria}.`,
            });
        if (mb.formatoMemoria !== ram.formatoMemoria)
            errores.push({
                codigo: "FORMATO_INCOMPATIBLE",
                campo: "memoriaId",
                message: `La memoria es ${ram.formatoMemoria} y la motherboard usa ${mb.formatoMemoria}.`,
            });
        if (ram.modulos * seleccion.cantidadMemorias > mb.ranurasMemoria)
            errores.push({
                codigo: "RANURAS_INSUFICIENTES",
                campo: "cantidadMemorias",
                message: `La selección ocupa ${ram.modulos * seleccion.cantidadMemorias} ranuras y la motherboard tiene ${mb.ranurasMemoria}.`,
            });
        if (ram.capacidadGb * seleccion.cantidadMemorias > mb.memoriaMaxGb)
            errores.push({
                codigo: "CAPACIDAD_EXCEDIDA",
                campo: "cantidadMemorias",
                message: `La selección suma ${ram.capacidadGb * seleccion.cantidadMemorias} GB y la motherboard admite hasta ${mb.memoriaMaxGb} GB.`,
            });
    }
    if (componentes.some((p) => p.especificaciones?.demostracion))
        advertencias.push({
            codigo: "DATOS_DEMOSTRACION",
            message:
                "Esta selección incluye fichas de demostración. Confirmá los modelos y sus especificaciones reales antes de comprar.",
        });
    advertencias.push({
        codigo: "ALCANCE_BASICO",
        message:
            "Validación básica de procesador, motherboard y RAM. Falta verificar soporte de CPU y versión de BIOS, velocidades y QVL de memoria, fuente, refrigeración, gabinete y demás componentes.",
    });
    return {
        alcance,
        compatible: errores.length === 0,
        disponible: !advertencias.some(
            (a) => a.codigo === "STOCK_INSUFICIENTE",
        ),
        moneda: "ARS",
        total: importe(total),
        capacidadMemoriaGb: ram
            ? ram.capacidadGb * seleccion.cantidadMemorias
            : null,
        componentes,
        errores,
        advertencias,
        consultadoEn: new Date().toISOString(),
    };
}
