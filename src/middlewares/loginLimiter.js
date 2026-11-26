import { rateLimit } from "express-rate-limit";
import { config } from "../config/env.js";
import ApiError from "../utils/ApiError.js";

export default rateLimit({
    windowMs: config.loginWindowMs,
    limit: config.loginMaxAttempts,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    skipSuccessfulRequests: true,
    handler: (req, res, next) =>
        next(
            new ApiError(
                429,
                "Demasiados intentos de autenticación. Reintentá cuando termine el tiempo indicado en Retry-After",
            ),
        ),
});
