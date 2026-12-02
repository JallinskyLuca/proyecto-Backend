import { Router } from "express";
import {
    registrar,
    login,
    me,
    logout,
    password,
} from "../controllers/authController.js";
import verificarToken from "../middlewares/authMiddleware.js";
import loginLimiter from "../middlewares/loginLimiter.js";
import registroLimiter from "../middlewares/registroLimiter.js";
const router = Router();
router.post("/register", registroLimiter, registrar);
router.post("/login", loginLimiter, login);
router.get("/me", verificarToken, me);
router.post("/logout", verificarToken, logout);
router.post("/password", verificarToken, loginLimiter, password);
export default router;
