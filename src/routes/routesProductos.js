import { Router } from "express";
import * as controller from "../controllers/productosController.js";
import verificarToken, {
    autenticarOpcional,
} from "../middlewares/authMiddleware.js";
import soloAdmin from "../middlewares/rolesMiddleware.js";
const router = Router();
router.get("/", autenticarOpcional, controller.listar);
router.get("/categorias", controller.categorias);
router.get(
    "/:id/movimientos",
    verificarToken,
    soloAdmin,
    controller.movimientos,
);
router.post("/:id/movimientos", verificarToken, soloAdmin, controller.stock);
router.get("/:id", autenticarOpcional, controller.obtener);
router.post("/", verificarToken, soloAdmin, controller.crear);
router.put("/:id", verificarToken, soloAdmin, controller.reemplazar);
router.patch("/:id", verificarToken, soloAdmin, controller.actualizar);
router.delete("/:id", verificarToken, soloAdmin, controller.eliminar);
export default router;
