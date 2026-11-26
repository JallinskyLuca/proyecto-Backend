import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export function archivoPrivado(nombre) {
    const directory = process.env.JSON_DATA_DIR
        ? path.resolve(process.env.JSON_DATA_DIR)
        : fileURLToPath(new URL("../../../.local-data/", import.meta.url));
    fs.mkdirSync(directory, { recursive: true });
    const file = path.join(directory, `${nombre}.json`);
    if (!fs.existsSync(file)) fs.writeFileSync(file, "[]", { flag: "wx" });
    return file;
}

export function crearStore(url) {
    return {
        leer() {
            const rows = JSON.parse(fs.readFileSync(url, "utf8"));
            if (!Array.isArray(rows))
                throw new Error("El archivo de datos debe contener un listado");
            return rows;
        },
        guardar(rows) {
            const file = url instanceof URL ? fileURLToPath(url) : url;
            const temporary = `${file}.${process.pid}.tmp`;
            try {
                fs.writeFileSync(
                    temporary,
                    JSON.stringify(rows, null, 2),
                    "utf8",
                );
                fs.renameSync(temporary, file);
            } finally {
                if (fs.existsSync(temporary)) fs.unlinkSync(temporary);
            }
        },
    };
}

export function siguienteId(rows) {
    const id = rows.reduce((max, row) => Math.max(max, row.id), 0) + 1;
    if (!Number.isSafeInteger(id) || id < 1)
        throw new Error("No se puede generar un ID seguro");
    return id;
}
