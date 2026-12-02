import express from "express";
import { cabecerasSeguras, protegerHost, protegerSolicitudApi, limiteApi, registrarSeguridad } from "./middlewares/seguridadHttp.js";
import productosRouter from "./routes/routesProductos.js";
import authRouter from "./routes/routesAuth.js";
import categoriasRouter from "./routes/routesCategorias.js";
import configuracionesRouter from "./routes/routesConfiguraciones.js";
import docsRouter from "./routes/routesDocs.js";
import carritoRouter from "./routes/routesCarrito.js";
import pedidosRouter from "./routes/routesPedidos.js";
import webhooksRouter from "./routes/routesWebhooks.js";
import { entorno } from "./config/entorno.js";
import ApiError from "./utils/ApiError.js";
import errorHandler from "./middlewares/errorHandler.js";
import { fileURLToPath } from "node:url";

const app = express();
app.disable("x-powered-by");
app.use(cabecerasSeguras, registrarSeguridad, protegerHost());

// En el entorno local la IP se obtiene del socket, sin confiar en cabeceras del cliente.
app.set("trust proxy", false);

// El frontend y Postman usan JSON. No se aceptan formularios ni cuerpos comprimidos.
app.use("/api", limiteApi, protegerSolicitudApi, express.json({ limit: "100kb", inflate: false }));

// Conectar el router de productos bajo el prefijo /api/productos
app.use("/api/productos", productosRouter);
app.get("/api/entorno", (req, res) => {
  res.set("Cache-Control", "no-store");
  res.json({ status: "success", data: entorno });
});
app.use("/api/carrito", carritoRouter);
app.use("/api/pedidos", pedidosRouter);
app.use("/api/webhooks", webhooksRouter);
app.use("/api/auth", (req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
app.use("/api/auth", authRouter);
app.use("/api/categorias", categoriasRouter);
app.use("/api/configuraciones", configuracionesRouter);
app.use("/api", docsRouter);

// El catálogo comparte origen con la API y conserva la ruta raíz de diagnóstico.
app.use(
  "/catalogo",
  (req, res, next) => {
    res.set(
      "Content-Security-Policy",
      "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' https://imagenes.compragamer.com; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'",
    );
    res.set("X-Content-Type-Options", "nosniff");
    res.set("Referrer-Policy", "same-origin");
    next();
  },
  express.static(
    fileURLToPath(new URL("../public/catalogo/", import.meta.url)),
  ),
);

// Ruta raíz de verificación
app.get("/catalogo/campos-componentes.js", (req, res) =>
  res.sendFile(
    fileURLToPath(
      new URL("./validators/camposComponentes.js", import.meta.url),
    ),
  ),
);
app.get("/catalogo/checkout-url.js", (req, res) =>
  res.sendFile(fileURLToPath(new URL("./utils/checkoutUrl.js", import.meta.url))),
);
app.get("/", (req, res) => {
  res.json({
    status: "success",
    message: "¡API de productos funcionando correctamente!",
  });
});

// Middleware para rutas no encontradas (Error 404)
app.use((req, res, next) => {
  next(new ApiError(404, "Ruta no encontrada"));
});

app.use(errorHandler);

// El servidor importa esta aplicación para abrir el puerto HTTP.
export default app;
