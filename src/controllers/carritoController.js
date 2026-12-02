import * as service from "../services/carritoService.js";
import {
  itemCarrito,
  itemsCarrito,
  versionCarrito,
} from "../validators/carrito.js";
import { validarId } from "../validators/validaciones.js";
import ApiError from "../utils/ApiError.js";
const send = (res, data) => res.json({ status: "success", data });
export async function cotizar(req, res) {
  send(res, await service.cotizarCarrito(req.body));
}
export async function listar(req, res) {
  send(res, await service.listarCarrito(req.usuario.id));
}
export async function agregar(req, res) {
  const version = versionCarrito(req.body, [
    "version",
    "productoId",
    "cantidad",
  ]);
  const item = itemCarrito(req.body, ["version", "productoId", "cantidad"]);
  send(
    res,
    await service.cambiarCarrito(req.usuario.id, version, "agregar", [item]),
  );
}
export async function importar(req, res) {
  const items = itemsCarrito(req.body, true);
  send(
    res,
    await service.cambiarCarrito(
      req.usuario.id,
      req.body.version,
      "importar",
      items,
    ),
  );
}
export async function cantidad(req, res) {
  const version = versionCarrito(req.body, ["version", "cantidad"]);
  const item = itemCarrito({
    productoId: validarId(req.params.productoId),
    cantidad: req.body.cantidad,
  });
  send(
    res,
    await service.cambiarCarrito(req.usuario.id, version, "cantidad", [item]),
  );
}
export async function quitar(req, res) {
  send(
    res,
    await service.cambiarCarrito(
      req.usuario.id,
      versionCarrito(req.body),
      "quitar",
      [{ productoId: validarId(req.params.productoId) }],
    ),
  );
}
export async function vaciar(req, res) {
  send(
    res,
    await service.cambiarCarrito(
      req.usuario.id,
      versionCarrito(req.body),
      "vaciar",
    ),
  );
}
export function sinQuery(req, res, next) {
  if (Object.keys(req.query).length)
    throw new ApiError(400, "El carrito no admite parámetros de consulta");
  next();
}
