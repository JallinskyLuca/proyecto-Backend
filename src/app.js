import express from "express";
import productosRouter from "./routes/routesProductos.js";
import authRouter from "./routes/routesAuth.js";
import categoriasRouter from "./routes/routesCategorias.js";
import configuracionesRouter from "./routes/routesConfiguraciones.js";
import docsRouter from "./routes/routesDocs.js";
import ApiError from "./utils/ApiError.js";
import errorHandler from "./middlewares/errorHandler.js";
import { fileURLToPath } from "node:url";

const app = express();

// En el entorno local la IP se obtiene del socket, sin confiar en cabeceras del cliente.
app.set("trust proxy", false);

// Middlewares globales (Indispensables para que Express procese JSON)
app.use(express.json({ limit: "100kb" }));
app.use(express.urlencoded({ extended: true, limit: "100kb" }));

// Conectar el router de productos bajo el prefijo /api/productos
app.use("/api/productos", productosRouter);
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
            "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'",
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

// Exportamos la aplicación para que el arranque y las pruebas puedan reutilizarla.
export default app;
