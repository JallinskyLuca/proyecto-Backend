import { parseArgs } from "node:util";
import { crearRespaldo, restaurarRespaldo } from "../src/database/respaldos.js";
try {
    const { positionals, values } = parseArgs({
        allowPositionals: true,
        options: { file: { type: "string" } },
    });
    if (positionals[0] === "create" && positionals.length === 1 && !values.file)
        console.log(`Respaldo privado creado: ${await crearRespaldo()}`);
    else if (
        positionals[0] === "restore" &&
        positionals.length === 1 &&
        values.file
    )
        console.log(
            `Restauración comprobable en la base nueva: ${await restaurarRespaldo(values.file)}. La aplicación sigue usando su base original.`,
        );
    else
        throw new Error(
            "Usar npm run db:backup o npm run db:restore -- --file .backups/archivo.dump",
        );
} catch (error) {
    console.error(error.message);
    process.exitCode = 1;
}
