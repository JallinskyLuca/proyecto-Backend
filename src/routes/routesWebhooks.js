import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { webhook } from "../controllers/pagosController.js";
import ApiError from "../utils/ApiError.js";
const router = Router();
router.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  res.once("finish", () =>
    console.info(
      JSON.stringify({
        evento: res.statusCode < 300 ? "webhook_recibido" : "webhook_rechazado",
        solicitud: req.requestId,
        recepcion: res.locals.eventoId ?? null,
        estado: res.statusCode,
        ...(req.webhookMotivo ? { motivo: req.webhookMotivo } : {}),
      }),
    ),
  );
  next();
});
router.use(
  rateLimit({
    windowMs: 60000,
    limit: 120,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (req, res, next) =>
      next(new ApiError(429, "Límite de notificaciones alcanzado")),
  }),
);
router.post("/mercadopago", webhook);
export default router;
