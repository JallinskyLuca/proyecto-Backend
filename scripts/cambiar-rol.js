import { parseArgs } from "node:util";
import { cambiarRol } from "../src/services/usuariosService.js";
import { cerrarPool } from "../src/config/pool.js";
try {
    const { values } = parseArgs({
        options: { email: { type: "string" }, rol: { type: "string" } },
    });
    const usuario = await cambiarRol(values.email, values.rol);
    console.log(
        `Rol de la cuenta #${usuario.id} actualizado a ${usuario.rol}.`,
    );
} catch (error) {
    console.error(
        error.statusCode
            ? error.message
            : "No se pudo cambiar el rol. Revisá el almacenamiento y la configuración local.",
    );
    process.exitCode = 1;
} finally {
    await cerrarPool();
}
