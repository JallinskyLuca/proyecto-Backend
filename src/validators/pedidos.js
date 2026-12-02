import { objetoCarrito, versionCarrito } from "./carrito.js";
import ApiError from "../utils/ApiError.js";

export function crearPedidoEntrada(body) {
  const version = versionCarrito(body, [
    "version",
    "revision",
    "claveIdempotencia",
  ]);
  if (
    typeof body.revision !== "string" ||
    !/^[a-f0-9]{64}$/.test(body.revision)
  )
    throw new ApiError(400, "Actualizá el carrito para confirmar sus precios", [
      { field: "revision", message: "Copiá la revisión recibida del carrito" },
    ]);
  if (
    typeof body.claveIdempotencia !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      body.claveIdempotencia,
    )
  )
    throw new ApiError(
      400,
      "Enviar una claveIdempotencia UUID v4 para esta confirmación",
    );
  return {
    version,
    revision: body.revision,
    claveIdempotencia: body.claveIdempotencia.toLowerCase(),
  };
}
export function cancelarPedidoEntrada(body) {
  objetoCarrito(body ?? {}, []);
}
