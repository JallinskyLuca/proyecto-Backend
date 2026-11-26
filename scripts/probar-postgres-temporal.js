import { spawnSync } from "node:child_process";
import { mkdtemp, rm, access } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import net from "node:net";
import { once } from "node:events";
import { openSync, closeSync, readFileSync, existsSync } from "node:fs";

const root = path.resolve(fileURLToPath(new URL("../", import.meta.url)));
const bin =
    process.env.PG_BIN_DIR ??
    (process.platform === "win32" ? "C:/Program Files/PostgreSQL/19/bin" : "");
const executable = (name) =>
    bin
        ? path.join(bin, name + (process.platform === "win32" ? ".exe" : ""))
        : name;
if (bin) await access(executable("initdb"));
const temp = await mkdtemp(path.join(root, ".review-tmp-"));
if (
    path.dirname(temp) !== root ||
    !path.basename(temp).startsWith(".review-tmp-")
)
    throw new Error("Ruta temporal inválida");
const dataDir = path.join(temp, "cluster");
let started = false;
let removable = true;
const run = (name, args) => {
    // En Windows un servidor en segundo plano puede mantener abiertos los pipes heredados.
    const logPath = path.join(temp, `${name}.log`);
    const log = openSync(logPath, "a");
    let result;
    try {
        result = spawnSync(executable(name), args, {
            cwd: root,
            stdio: ["ignore", log, log],
            windowsHide: true,
            timeout: 30000,
        });
    } finally {
        closeSync(log);
    }
    if (result.status !== 0)
        throw new Error(
            `${name} falló: ${result.error?.message ?? readFileSync(logPath, "utf8")}`,
        );
};
try {
    const reservation = net.createServer();
    reservation.listen(0, "127.0.0.1");
    await once(reservation, "listening");
    const port = reservation.address().port;
    await new Promise((resolve) => reservation.close(resolve));
    console.log(
        "Preparando PostgreSQL temporal con datos ficticios, separado de las instalaciones del usuario.",
    );
    run("initdb", [
        "-D",
        dataDir,
        "-U",
        "postgres",
        "--auth=trust",
        "--encoding=UTF8",
        "--no-locale",
    ]);
    started = true;
    run("pg_ctl", [
        "-D",
        dataDir,
        "-l",
        path.join(temp, "postgres.log"),
        "-o",
        `-h 127.0.0.1 -p ${port} -F`,
        "-w",
        "start",
    ]);
    const result = spawnSync(
        process.execPath,
        ["--test", "tests/postgres.integration.js"],
        {
            cwd: root,
            stdio: "inherit",
            windowsHide: true,
            timeout: 60000,
            env: {
                ...process.env,
                PGHOST: "127.0.0.1",
                PGPORT: String(port),
                PGUSER: "postgres",
                PGPASSWORD: "solo-pruebas-temporales",
                PGDATABASE: "postgres",
                STORAGE_DRIVER: "json",
            },
        },
    );
    process.exitCode = result.status ?? 1;
} catch (error) {
    console.error(error.message);
    process.exitCode = 1;
} finally {
    if (started && existsSync(path.join(dataDir, "postmaster.pid"))) {
        try {
            run("pg_ctl", ["-D", dataDir, "-m", "fast", "-w", "stop"]);
        } catch {
            removable = false;
            console.error(
                `No se pudo detener el servidor temporal. Se conservó su carpeta: ${temp}`,
            );
            process.exitCode = 1;
        }
    }
    if (removable) await rm(temp, { recursive: true, force: true });
}
