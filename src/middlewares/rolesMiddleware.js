import ApiError from "../utils/ApiError.js";
import { ROLES } from "../utils/roles.js";

export default function soloAdmin(req, res, next) {
    if (req.usuario?.rol !== ROLES.ADMIN) {
        return next(
            new ApiError(
                403,
                "Se requiere el rol de administrador para modificar productos",
            ),
        );
    }
    next();
}
