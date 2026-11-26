import pg from "pg";
import { obtenerConfiguracionPostgres } from "../config/database.js";

export async function crearBase() {
    const config = obtenerConfiguracionPostgres();
    // Los nombres SQL no admiten parámetros; restringimos explícitamente el identificador.
    if (!/^[a-z_][a-z0-9_]{0,62}$/.test(config.database))
        throw new Error(
            "PGDATABASE debe ser un nombre simple en minúsculas, con letras, números o guiones bajos",
        );
    const pool = new pg.Pool({ ...config, database: "postgres" });
    try {
        const existing = await pool.query(
            "SELECT 1 FROM pg_database WHERE datname=$1",
            [config.database],
        );
        if (existing.rowCount) return false;
        try {
            await pool.query(`CREATE DATABASE "${config.database}"`);
        } catch (error) {
            if (error.code === "42P04") return false;
            throw error;
        }
        return true;
    } finally {
        await pool.end();
    }
}
