// Este servidor mínimo es el único destino del túnel; no monta catálogo, auth ni administración.
import express from "express";
import { rateLimit } from "express-rate-limit";
import { cabecerasSeguras, protegerHost, protegerSolicitudApi, registrarSeguridad } from "./middlewares/seguridadHttp.js";
import { configurarServidorHttp } from "./config/servidorHttp.js";
import { mpConfig } from "./config/mercadopago.js";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import webhooks from "./routes/routesWebhooks.js";
import errorHandler from "./middlewares/errorHandler.js";
import { exigirDemo } from "./services/pedidosService.js";
import { config } from "./config/env.js";
import { cerrarPool, verificarAlmacenamiento } from "./config/pool.js";
const app = express();
app.disable("x-powered-by");
app.set("trust proxy", false);
app.use(cabecerasSeguras, registrarSeguridad);
// Descartar cabeceras reenviadas antes de cualquier limitador; la IP es la del socket.
app.use((req, res, next) => {
  delete req.headers["x-forwarded-for"];
  delete req.headers["forwarded"];
  delete req.headers["x-real-ip"];
  next();
});
// Cuota agregada para todo el tráfico público, también retorno y rutas inexistentes.
app.use(rateLimit({ windowMs: 60000, limit: 120, standardHeaders: "draft-8", legacyHeaders: false,
  message: { status: "error", message: "Límite del gateway alcanzado. Esperá un minuto." } }));
app.use(protegerHost({ origenPublico: mpConfig.origin }));
app.use((req, res, next) => {
  res.set({
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    "Content-Security-Policy":
      "default-src 'none'; style-src 'self'; img-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
  });
  next();
});
app.use("/api", protegerSolicitudApi, express.json({ limit: "20kb", inflate: false }));
app.use("/api/webhooks", webhooks);
app.get("/pago/retorno", (req, res) => {
  // Los parámetros del proveedor no prueban aprobación y no se muestran ni se copian a enlaces.
  res
    .type("html")
    .send(
      `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Volver a GEB Hardware</title><link rel="stylesheet" href="/pago/retorno.css"></head><body><main><img src="/pago/logo.png" width="64" height="64" alt="GEB Hardware"><h1>Consultá el resultado en Mis pedidos</h1><p>El backend verifica el pago de prueba con Mercado Pago. Volver a esta página todavía no confirma el pedido.</p><a href="http://localhost:${config.port}/catalogo/#pedidos">Volver a Mis pedidos</a><p class="note">Demo educativa · Sin cobros reales. La tienda se abre en la computadora donde está ejecutándose el proyecto.</p></main></body></html>`,
    );
});
app.get("/pago/retorno.css", (req, res) =>
  res
    .type("css")
    .send(
      "body{margin:0;background:#f3f6fa;color:#19354f;font-family:system-ui,sans-serif;line-height:1.65}main{box-sizing:border-box;margin:10vh auto;padding:32px;max-width:560px}h1{font-size:clamp(26px,6vw,34px);line-height:1.2;letter-spacing:-.7px}p{color:#536b80}a{display:block;border-radius:9px;padding:13px 20px;text-align:center;background:#1473e6;color:white;font-weight:700;text-decoration:none}.note{font-size:12px;margin-top:24px}a:focus-visible{outline:3px solid #0aa7ac;outline-offset:4px}",
    ),
);
app.get("/pago/logo.png", (req, res) =>
  res.sendFile(
    fileURLToPath(
      new URL(
        "../public/catalogo/assets/branding/favicon-geb.png",
        import.meta.url,
      ),
    ),
  ),
);
app.use((req, res) =>
  res.status(404).json({ status: "error", message: "Ruta no disponible" }),
);
app.use(errorHandler);
export default app;
if (
  process.argv[1] &&
  fileURLToPath(import.meta.url) === resolve(process.argv[1])
) {
  try {
    exigirDemo();
    await verificarAlmacenamiento();
    const server = app.listen(3013, "127.0.0.1", () =>
      console.log(
        "Gateway demo en http://127.0.0.1:3013. El túnel debe apuntar solo a este puerto.",
      ),
    );
    configurarServidorHttp(server);
    server.on("error", async (e) => {
      console.error("No se pudo abrir el gateway:", e.code);
      process.exitCode = 1;
      await cerrarPool();
    });
    const stop = () =>
      server.close(async () => {
        await cerrarPool();
      });
    process.on("SIGINT", stop);
    process.on("SIGTERM", stop);
  } catch (e) {
    console.error("Gateway no iniciado:", e.code ?? "CONFIGURACION");
    process.exitCode = 1;
    await cerrarPool();
  }
}
