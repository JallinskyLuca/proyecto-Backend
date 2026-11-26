const driver = process.env.STORAGE_DRIVER ?? "json";
if (!["json", "postgres"].includes(driver))
    throw new Error("STORAGE_DRIVER debe ser json o postgres");

export const storageDriver = driver;

// Se consulta al abrir una conexión, también desde los comandos db:* en modo JSON.
export function obtenerConfiguracionPostgres() {
    const port = Number(process.env.PGPORT ?? "5433");
    if (
        !/^\d+$/.test(process.env.PGPORT ?? "5433") ||
        !Number.isInteger(port) ||
        port < 1 ||
        port > 65535
    ) {
        throw new Error("PGPORT debe ser un entero entre 1 y 65535");
    }
    if (!process.env.PGPASSWORD)
        throw new Error("Completá PGPASSWORD en el archivo .env privado");
    return {
        host: process.env.PGHOST ?? "127.0.0.1",
        port,
        database: process.env.PGDATABASE ?? "tienda_backend",
        user: process.env.PGUSER ?? "postgres",
        password: process.env.PGPASSWORD,
        max: 5,
        connectionTimeoutMillis: 5000,
        idleTimeoutMillis: 1000,
        ssl: false,
    };
}
