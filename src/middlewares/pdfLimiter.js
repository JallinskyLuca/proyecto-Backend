import { rateLimit } from "express-rate-limit";
import ApiError from "../utils/ApiError.js";
// Un mismo límite protege las dos rutas de generación y usa la IP validada del socket.
export default rateLimit({ windowMs: 60000, limit: 10, standardHeaders: "draft-8", legacyHeaders: false,
  handler: (req, res, next) => next(new ApiError(429, "Generaste varios PDF. Esperá un minuto y volvé a intentar.")) });
