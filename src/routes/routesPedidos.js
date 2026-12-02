import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import verificarToken from "../middlewares/authMiddleware.js";
import ApiError from "../utils/ApiError.js";
import * as c from "../controllers/pedidosController.js";
import * as pagos from "../controllers/pagosController.js";
import { comprobante } from "../controllers/pdfController.js";
import pdfLimiter from "../middlewares/pdfLimiter.js";
const router = Router();
router.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  res.once("finish", () => {
    if (res.statusCode >= 400 || req.method !== "GET")
      console.info(
        JSON.stringify({
          evento:
            res.statusCode >= 400 ? "pedido_rechazado" : "pedido_operacion",
          solicitud: req.requestId,
          usuario: req.usuario?.id ?? null,
          metodo: req.method,
          estado: res.statusCode,
          pedido: res.locals.pedidoId ?? null,
          estadoPedido: res.locals.pedidoEstado ?? null,
        }),
      );
  });
  next();
});
router.use(
  rateLimit({
    windowMs: 60000,
    limit: 60,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (req, res, next) =>
      next(
        new ApiError(429, "Demasiadas consultas de pedidos. Esperá un minuto"),
      ),
  }),
);
router.use(verificarToken);
router.get("/", c.listar);
router.post(
  "/",
  c.sinQuery,
  rateLimit({
    windowMs: 60000,
    limit: 10,
    keyGenerator: (req) => String(req.usuario.id),
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (req, res, next) =>
      next(new ApiError(429, "Demasiadas confirmaciones. Esperá un minuto")),
  }),
  c.crear,
);
router.get("/:id", c.sinQuery, c.obtener);
router.get("/:id/pdf", c.sinQuery, pdfLimiter, comprobante);
const limitePagos = rateLimit({
  windowMs: 60000,
  limit: 5,
  keyGenerator: (req) => String(req.usuario.id),
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: (req, res, next) =>
    next(
      new ApiError(
        429,
        "Esperá un minuto antes de volver a consultar o iniciar el pago",
      ),
    ),
});
router.post("/:id/checkout", c.sinQuery, limitePagos, pagos.checkout);
router.post("/:id/conciliar", c.sinQuery, limitePagos, pagos.conciliar);
router.post("/:id/cancelar", c.sinQuery, c.cancelar);
export default router;
