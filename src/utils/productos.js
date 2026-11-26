import { randomUUID } from "node:crypto";
export const IMAGENES = [
    "hero",
    "teclado",
    "teclado-compacto",
    "auriculares",
    "mouse",
    "arduino",
    "esp32",
    "sensor",
    "procesador",
    "memoria",
    "grafica",
    "almacenamiento",
    "motherboard",
    "fuente",
    "gabinete",
    "monitor",
    "conectividad",
    "protoboard",
    "cables",
    "rele",
    "pantalla",
    "multimetro",
    "soldador",
];
export const generarSku = () =>
    `GEB-${randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase()}`;
export const paginar = (data, total, pagina, limite) => ({
    data,
    paginacion: {
        pagina,
        limite,
        total,
        paginas: Math.ceil(total / limite),
        hayAnterior: pagina > 1,
        haySiguiente: pagina < Math.ceil(total / limite),
    },
});
