import { parseArgs } from "node:util";
import { obtenerPool, cerrarPool } from "../src/config/pool.js";
import { migrar } from "../src/database/migraciones.js";
import { importarJson } from "../src/database/importarJson.js";
import { crearBase } from "../src/database/crearBase.js";

try {
    const { positionals } = parseArgs({ allowPositionals: true });
    if (positionals.length !== 1)
        throw new Error(
            "Usar db:create, db:check, db:migrate o db:import-json",
        );
    const action = positionals[0];
    if (action === "create") {
        console.log(
            (await crearBase())
                ? "Base PostgreSQL creada."
                : "La base ya existe; no se modificó.",
        );
    } else if (action === "check") {
        const { rows } = await obtenerPool().query(
            "SELECT current_database() AS database, current_user AS usuario, current_setting('server_version') AS version",
        );
        console.log(
            `Conexión PostgreSQL ${rows[0].version} correcta: base ${rows[0].database}, usuario ${rows[0].usuario}.`,
        );
    } else if (action === "migrate") {
        const applied = await migrar();
        console.log(
            applied.length
                ? `Migraciones aplicadas: ${applied.join(", ")}`
                : "Migraciones al día; no se modificó el esquema.",
        );
    } else if (action === "import-json") {
        const result = await importarJson();
        console.log(
            `Importación completada: ${result.productos} productos y ${result.usuarios} usuarios. JSON originales conservados.`,
        );
    } else throw new Error("Comando de base de datos desconocido");
} catch (error) {
    const messages = {
        "28P01":
            "La autenticación PostgreSQL falló. Revisá PGUSER y PGPASSWORD en .env.",
        "3D000":
            "La base indicada en PGDATABASE no existe. Creala primero en pgAdmin.",
        "42P01": "Faltan tablas. Ejecutá npm run db:migrate antes de importar.",
        ECONNREFUSED:
            "PostgreSQL no acepta la conexión. Revisá el servicio, PGHOST y PGPORT.",
    };
    console.error(
        messages[error.code] ??
            (error.name === "SyntaxError"
                ? "Un archivo JSON de origen tiene un formato inválido."
                : error.code
                  ? `La operación PostgreSQL falló (${error.code}). Revisá la configuración y el esquema.`
                  : error.message),
    );
    process.exitCode = 1;
} finally {
    await cerrarPool();
}
