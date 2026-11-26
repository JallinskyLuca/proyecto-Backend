import { Router } from "express";
import * as c from "../controllers/categoriasController.js";
import verificarToken from "../middlewares/authMiddleware.js";
import soloAdmin from "../middlewares/rolesMiddleware.js";
const router = Router();
router.get("/", c.listar);
router.post("/", verificarToken, soloAdmin, c.crear);
router.put("/:id", verificarToken, soloAdmin, c.actualizar);
export default router;
