import { rateLimit } from "express-rate-limit";
import ApiError from "../utils/ApiError.js";
export default rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: (req, res, next) =>
    next(
      new ApiError(
        429,
        "Demasiados intentos de registro. Reintentá cuando termine el tiempo indicado en Retry-After.",
      ),
    ),
});
