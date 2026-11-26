import { readFile, readdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import { obtenerPool } from "../config/pool.js";

export async function migrar() {
    const client = await obtenerPool().connect();
    try {
        await client.query("BEGIN");
        await client.query("SELECT pg_advisory_xact_lock(1800251126)");
        await client.query(
            "CREATE TABLE IF NOT EXISTS schema_migrations (nombre TEXT PRIMARY KEY, checksum TEXT NOT NULL, aplicada_en TIMESTAMPTZ NOT NULL DEFAULT now())",
        );
        const directory = new URL(
            "../../database/migrations/",
            import.meta.url,
        );
        const files = (await readdir(directory))
            .filter((name) => /^\d+_[a-z0-9_]+\.sql$/.test(name))
            .sort();
        const aplicadas = [];
        for (const nombre of files) {
            const sql = (
                await readFile(new URL(nombre, directory), "utf8")
            ).replaceAll("\r\n", "\n");
            const checksum = createHash("sha256").update(sql).digest("hex");
            const previous = await client.query(
                "SELECT checksum FROM schema_migrations WHERE nombre=$1",
                [nombre],
            );
            if (previous.rowCount) {
                if (previous.rows[0].checksum !== checksum)
                    throw new Error(
                        `La migración aplicada ${nombre} fue modificada; creá una migración nueva`,
                    );
                continue;
            }
            await client.query(sql);
            await client.query(
                "INSERT INTO schema_migrations (nombre, checksum) VALUES ($1, $2)",
                [nombre, checksum],
            );
            aplicadas.push(nombre);
        }
        await client.query("COMMIT");
        return aplicadas;
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
}
