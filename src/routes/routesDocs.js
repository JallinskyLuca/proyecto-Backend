import { Router } from "express";
import { fileURLToPath } from "node:url";
import getSwaggerPath from "swagger-ui-dist/absolute-path.js";
import express from "express";

const router = Router();
const directory = fileURLToPath(new URL("../../public/api-docs/", import.meta.url));
router.get("/openapi.json", (req, res) => {
    res.set("X-Content-Type-Options", "nosniff");
    res.sendFile("openapi.json", { root: directory });
});
router.use("/docs", (req, res, next) => {
    // Swagger genera estilos en sus componentes. Los scripts y las conexiones siguen siendo locales.
    res.set("Content-Security-Policy", "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'");
    res.set("X-Content-Type-Options", "nosniff");
    res.set("Referrer-Policy", "same-origin");
    next();
});
for (const file of ["swagger-ui.css", "swagger-ui-bundle.js"]) {
    router.get(`/docs/assets/${file}`, (req, res) => {
        res.sendFile(file, { root: getSwaggerPath() });
    });
}
router.use("/docs", express.static(directory, { index: "index.html", dotfiles: "deny" }));
export default router;
