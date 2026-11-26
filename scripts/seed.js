import { sembrarCatalogo } from "../src/database/sembrarCatalogo.js";
import { cerrarPool } from "../src/config/pool.js";
try {
    const r = await sembrarCatalogo();
    console.log(
        `Catálogo de demostración: ${r.agregados} agregados, ${r.completados} completados. Precios ilustrativos; stock inicial cero. Las cuentas no se modificaron.`,
    );
} catch (error) {
    console.error(
        error.code
            ? `No se pudo cargar el catálogo (${error.code}). Ejecutá primero las migraciones.`
            : error.message,
    );
    process.exitCode = 1;
} finally {
    await cerrarPool();
}
