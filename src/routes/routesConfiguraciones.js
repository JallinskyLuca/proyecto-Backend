import { Router } from "express";
import {
  opciones,
  validar,
  mias,
  guardar,
  obtener,
  eliminar,
} from "../controllers/configuracionesController.js";
import verificarToken from "../middlewares/authMiddleware.js";
import { cotizacion, sinQueryPdf } from "../controllers/pdfController.js";
import pdfLimiter from "../middlewares/pdfLimiter.js";
const router = Router();
router.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
router.get("/opciones", opciones);
router.post("/validar", validar);
router.post("/pdf", sinQueryPdf, pdfLimiter, cotizacion);
router.get("/mias", verificarToken, mias);
router.post("/mias", verificarToken, guardar);
router.get("/mias/:id", verificarToken, obtener);
router.put("/mias/:id", verificarToken, guardar);
router.delete("/mias/:id", verificarToken, eliminar);
export default router;
