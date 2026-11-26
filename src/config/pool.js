import pg from "pg";
import { obtenerConfiguracionPostgres, storageDriver } from "./database.js";

let pool;
export function obtenerPool() {
    if (!pool) {
        pool = new pg.Pool(obtenerConfiguracionPostgres());
        pool.on("error", (error) =>
            console.error(
                "Error de conexión PostgreSQL:",
                error.code ?? "CONNECTION_ERROR",
            ),
        );
    }
    return pool;
}

export async function cerrarPool() {
    if (pool) {
        await pool.end();
        pool = undefined;
    }
}

export async function verificarAlmacenamiento() {
    if (storageDriver === "postgres") {
        await obtenerPool().query("SELECT id FROM productos LIMIT 0");
        await obtenerPool().query("SELECT id FROM usuarios LIMIT 0");
        await obtenerPool().query(
            "SELECT categoria_id, sku, stock FROM productos LIMIT 0",
        );
        await obtenerPool().query("SELECT id_hash FROM sesiones LIMIT 0");
        await obtenerPool().query("SELECT id FROM movimientos_stock LIMIT 0");
        await obtenerPool().query(
            "SELECT producto_id FROM componentes_pc LIMIT 0",
        );
    }
}
