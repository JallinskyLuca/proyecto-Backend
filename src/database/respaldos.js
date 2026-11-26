import { spawn } from "node:child_process";
import { mkdir, stat } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { obtenerConfiguracionPostgres } from "../config/database.js";

export const carpetaRespaldos = fileURLToPath(
    new URL("../../.backups/", import.meta.url),
);
function ejecutar(nombre, args) {
    const config = obtenerConfiguracionPostgres();
    const bin =
        process.env.PG_BIN_DIR ??
        (process.platform === "win32"
            ? "C:/Program Files/PostgreSQL/19/bin"
            : "");
    const command = bin
        ? path.join(bin, nombre + (process.platform === "win32" ? ".exe" : ""))
        : nombre;
    return new Promise((resolve, reject) => {
        // La contraseña viaja solo en el entorno del proceso, nunca en argumentos o logs.
        const child = spawn(command, args, {
            windowsHide: true,
            env: { ...process.env, PGPASSWORD: config.password },
            stdio: "ignore",
        });
        child.once("error", () =>
            reject(
                new Error(`No se pudo ejecutar ${nombre}. Revisá PG_BIN_DIR.`),
            ),
        );
        child.once("close", (code) =>
            code === 0
                ? resolve()
                : reject(
                      new Error(
                          `${nombre} falló (${code}). El destino original se conservó.`,
                      ),
                  ),
        );
    });
}
const conexion = (database) => {
    const c = obtenerConfiguracionPostgres();
    return [
        "--host",
        c.host,
        "--port",
        String(c.port),
        "--username",
        c.user,
        "--dbname",
        database,
        "--no-password",
    ];
};
export async function crearRespaldo() {
    await mkdir(carpetaRespaldos, { recursive: true });
    const database = obtenerConfiguracionPostgres().database;
    const file = path.join(
        carpetaRespaldos,
        `respaldo-${new Date().toISOString().replace(/[:.]/g, "-")}-${randomUUID().slice(0, 8)}.dump`,
    );
    await ejecutar("pg_dump", [
        ...conexion(database),
        "--format=custom",
        "--no-owner",
        "--no-privileges",
        "--file",
        file,
    ]);
    if ((await stat(file)).size === 0)
        throw new Error("El respaldo quedó vacío");
    return file;
}
export async function restaurarRespaldo(archivo) {
    const file = path.resolve(archivo);
    if (
        path.dirname(file) !== path.resolve(carpetaRespaldos) ||
        path.extname(file) !== ".dump" ||
        !(await stat(file)).isFile()
    )
        throw new Error("Elegí un archivo .dump dentro de .backups");
    const database = `restore_${randomUUID().replaceAll("-", "")}`;
    const admin = new pg.Pool({
        ...obtenerConfiguracionPostgres(),
        database: "postgres",
    });
    try {
        // Solo se crea un nombre nuevo generado internamente; nunca se limpia una base existente.
        await admin.query(`CREATE DATABASE "${database}"`);
        await ejecutar("pg_restore", [
            ...conexion(database),
            "--exit-on-error",
            "--single-transaction",
            "--no-owner",
            "--no-privileges",
            file,
        ]);
        const restored = new pg.Pool({
            ...obtenerConfiguracionPostgres(),
            database,
        });
        try {
            if (
                (
                    await restored.query(
                        "SELECT to_regclass('public.sesiones') AS tabla",
                    )
                ).rows[0].tabla
            )
                await restored.query(
                    "UPDATE sesiones SET revocado_en=now() WHERE revocado_en IS NULL",
                );
        } finally {
            await restored.end();
        }
        return database;
    } catch (error) {
        throw new Error(
            `${error.message} Base nueva de revisión: ${database}. No se cambió PGDATABASE.`,
            { cause: error },
        );
    } finally {
        await admin.end();
    }
}
