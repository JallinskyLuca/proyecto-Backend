import productos from "../repositories/configuracionesRepository.js";
import {
  obtenerCarrito,
  modificarCarrito,
} from "../repositories/carritoRepository.js";
import { storageDriver } from "../config/database.js";
import { entorno } from "../config/entorno.js";
import { aCentavos, importe } from "../utils/importes.js";
import {
  itemsCarrito,
  MAX_PRODUCTOS,
  MAX_CANTIDAD,
} from "../validators/carrito.js";
import ApiError from "../utils/ApiError.js";
import { revisionCarrito } from "../utils/revisionCarrito.js";

function requirePersistence() {
  if (storageDriver !== "postgres")
    throw new ApiError(
      503,
      "El carrito de tu cuenta no está disponible en esta instalación. Podés conservar una selección como visitante.",
    );
}
export async function cotizarItems(
  items,
  meta = { version: null, actualizadoEn: null },
) {
  const rows = items.length
    ? await productos.obtenerSeleccion(items.map((i) => i.productoId))
    : [];
  let total = 0n;
  const lines = items.map((item) => {
    const p = rows.find((r) => r.id === item.productoId);
    let price = 0n;
    if (p?.activo) {
      try {
        price = aCentavos(p.precio);
      } catch {
        /* La línea se informa sin precio. */
      }
    }
    if (!p?.activo || price < 1n)
      return {
        ...item,
        producto: null,
        precioUnitario: null,
        subtotal: null,
        stock: null,
        disponible: false,
        motivo: "Producto no disponible",
      };
    const subtotal = price * BigInt(item.cantidad);
    total += subtotal;
    return {
      ...item,
      producto: {
        id: p.id,
        nombre: p.nombre,
        sku: p.sku,
        imagen: p.imagen,
        origen: p.origen ?? null,
      },
      precioUnitario: importe(price),
      subtotal: importe(subtotal),
      stock: p.stockDisponible ?? p.stock,
      disponible: (p.stockDisponible ?? p.stock) >= item.cantidad,
      motivo:
        (p.stockDisponible ?? p.stock) >= item.cantidad
          ? null
          : "Stock insuficiente",
    };
  });
  return {
    ...meta,
    items: lines,
    moneda: "ARS",
    total: importe(total),
    totalParcial: lines.some((i) => i.producto === null),
    cantidadProductos: lines.length,
    unidades: items.reduce((n, i) => n + i.cantidad, 0),
    disponible: lines.length > 0 && lines.every((i) => i.disponible),
    consultadoEn: new Date().toISOString(),
    revision: revisionCarrito(items, rows),
    entorno: entorno.modo,
    comprasHabilitadas: false,
  };
}
export const cotizarCarrito = (body) => cotizarItems(itemsCarrito(body));
export async function listarCarrito(usuarioId) {
  requirePersistence();
  const cart = await obtenerCarrito(usuarioId);
  return cotizarItems(cart.items, cart);
}
export async function cambiarCarrito(
  usuarioId,
  version,
  operation,
  incoming = [],
) {
  requirePersistence();
  const cart = await modificarCarrito(
    usuarioId,
    version,
    async (current, client) => {
      if (["agregar", "importar"].includes(operation)) {
        const rows = await productos.obtenerSeleccion(
          incoming.map((i) => i.productoId),
          client,
        );
        if (
          incoming.some(
            (i) => !rows.some((p) => p.id === i.productoId && p.activo),
          )
        )
          throw new ApiError(
            404,
            "Uno de los productos ya no está disponible. Revisá tu selección.",
          );
      }
      const next = new Map(current.map((i) => [i.productoId, i.cantidad]));
      if (operation === "vaciar") next.clear();
      for (const i of incoming) {
        if (operation === "quitar") next.delete(i.productoId);
        else if (operation === "agregar")
          next.set(i.productoId, (next.get(i.productoId) ?? 0) + i.cantidad);
        else if (operation === "importar")
          next.set(
            i.productoId,
            Math.max(next.get(i.productoId) ?? 0, i.cantidad),
          );
        else {
          if (!next.has(i.productoId))
            throw new ApiError(404, "Este producto no está en tu carrito");
          next.set(i.productoId, i.cantidad);
        }
      }
      if (
        next.size > MAX_PRODUCTOS ||
        [...next.values()].some((q) => q > MAX_CANTIDAD)
      )
        throw new ApiError(
          400,
          "El carrito admite 30 productos distintos y hasta 10 unidades por producto",
        );
      return [...next].map(([productoId, cantidad]) => ({
        productoId,
        cantidad,
      }));
    },
  );
  return cotizarItems(cart.items, cart);
}
