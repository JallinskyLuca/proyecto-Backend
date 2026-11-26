import { Router } from "express";
import { opciones, validar } from "../controllers/configuracionesController.js";
const router = Router();
router.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
});
router.get("/opciones", opciones);
router.post("/validar", validar);
export default router;
