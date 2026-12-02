import app from "./app.js";
import { config } from "./config/env.js";
import { storageDriver } from "./config/database.js";
import { verificarAlmacenamiento, cerrarPool } from "./config/pool.js";
import { iniciarVencimientos } from "./services/pedidosService.js";
import { iniciarProcesamientoPagos } from "./services/pagosService.js";
import { configurarServidorHttp } from "./config/servidorHttp.js";

try {
  await verificarAlmacenamiento();
  const server = app.listen(config.port, "127.0.0.1");
  configurarServidorHttp(server);
  let detenerVencimientos = async () => {};
  let detenerPagos = async () => {};
  server.once("listening", () => {
    detenerVencimientos = iniciarVencimientos();
    detenerPagos = iniciarProcesamientoPagos();
    console.log(
      `Servidor escuchando en http://localhost:${config.port} (almacenamiento: ${storageDriver})`,
    );
  });
  server.on("error", async (error) => {
    console.error(
      error.code === "EADDRINUSE"
        ? `El puerto ${config.port} está ocupado. Elegí otro PORT en .env.`
        : "No se pudo iniciar el servidor.",
    );
    process.exitCode = 1;
    await cerrarPool();
  });
  let closing = false;
  const cerrar = () => {
    if (closing) return;
    closing = true;
    server.close(async () => {
      await detenerVencimientos();
      await detenerPagos();
      await cerrarPool();
    });
  };
  process.on("SIGINT", cerrar);
  process.on("SIGTERM", cerrar);
} catch (error) {
  console.error(
    `No se pudo iniciar el almacenamiento (${error.code ?? "CONFIG_ERROR"}). Revisá .env y ejecutá db:check y db:migrate.`,
  );
  process.exitCode = 1;
  await cerrarPool();
}
