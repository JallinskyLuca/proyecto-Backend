import { sembrarArmador } from "../src/database/sembrarArmador.js";
import { cerrarPool } from "../src/config/pool.js";
try {
    const r = await sembrarArmador();
    console.log(
        `Armador: ${r.productosAgregados} productos agregados, ${r.fichasAgregadas} fichas de demostración agregadas, ${r.omitidos} omitidos por nombre distinto. Stock y cuentas conservados.`,
    );
} catch (error) {
    console.error(
        error.code
            ? `No se pudo preparar el armador (${error.code}). Revisá las migraciones.`
            : error.message,
    );
    process.exitCode = 1;
} finally {
    await cerrarPool();
}
