import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import verificarToken from "../middlewares/authMiddleware.js";
import * as c from "../controllers/carritoController.js";
import ApiError from "../utils/ApiError.js";
const router = Router();
router.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  res.once("finish", () => {
    if (res.statusCode >= 400 || (req.usuario && req.method !== "GET"))
      console.info(
        JSON.stringify({
          evento:
            res.statusCode >= 400 ? "carrito_rechazado" : "carrito_modificado",
          solicitud: req.requestId,
          usuario: req.usuario?.id ?? null,
          metodo: req.method,
          estado: res.statusCode,
        }),
      );
  });
  next();
});
router.use(c.sinQuery);
router.use(
  rateLimit({
    windowMs: 60000,
    limit: 120,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (req, res, next) =>
      next(
        new ApiError(
          429,
          "Demasiadas operaciones de carrito. Esperá un minuto y reintentá.",
        ),
      ),
  }),
);
router.post("/cotizar", c.cotizar);
router.use(verificarToken);
router.get("/", c.listar);
router.post("/items", c.agregar);
router.patch("/items/:productoId", c.cantidad);
router.delete("/items/:productoId", c.quitar);
router.delete("/", c.vaciar);
router.post("/importar", c.importar);
export default router;
