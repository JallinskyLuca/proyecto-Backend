import ApiError from "../utils/ApiError.js";
export const MAX_PRODUCTOS = 30;
export const MAX_CANTIDAD = 10;
const invalid = (field, message) => {
  throw new ApiError(400, "Revisá los datos del carrito", [{ field, message }]);
};
export function objetoCarrito(body, allowed) {
  if (!body || typeof body !== "object" || Array.isArray(body))
    invalid("body", "Enviar un objeto JSON");
  for (const field of Object.keys(body))
    if (!allowed.includes(field)) invalid(field, "Campo no permitido");
}
export function versionCarrito(body, allowed = ["version"]) {
  objetoCarrito(body, allowed);
  if (!Number.isSafeInteger(body.version) || body.version < 0)
    invalid("version", "Enviar la versión actual del carrito");
  return body.version;
}
export function itemCarrito(body, allowed = ["productoId", "cantidad"]) {
  objetoCarrito(body, allowed);
  if (!Number.isSafeInteger(body.productoId) || body.productoId < 1)
    invalid("productoId", "Elegí un ID entero positivo");
  if (
    !Number.isInteger(body.cantidad) ||
    body.cantidad < 1 ||
    body.cantidad > MAX_CANTIDAD
  )
    invalid("cantidad", "Elegí de 1 a 10 unidades");
  return { productoId: body.productoId, cantidad: body.cantidad };
}
export function itemsCarrito(body, authenticated = false) {
  objetoCarrito(body, authenticated ? ["items", "version"] : ["items"]);
  if (authenticated) versionCarrito(body, ["items", "version"]);
  if (!Array.isArray(body.items) || body.items.length > 60)
    invalid("items", "Enviar una lista de hasta 30 productos distintos");
  const merged = new Map();
  for (const raw of body.items) {
    const p = itemCarrito(raw),
      cantidad = (merged.get(p.productoId) ?? 0) + p.cantidad;
    if (cantidad > MAX_CANTIDAD)
      invalid(
        "cantidad",
        "El total de un producto no puede superar 10 unidades",
      );
    merged.set(p.productoId, cantidad);
  }
  if (merged.size > MAX_PRODUCTOS)
    invalid("items", "El carrito admite hasta 30 productos distintos");
  return [...merged].map(([productoId, cantidad]) => ({
    productoId,
    cantidad,
  }));
}
