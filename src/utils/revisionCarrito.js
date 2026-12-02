import { createHmac } from "node:crypto";
import { config } from "../config/env.js";
import { aCentavos } from "./importes.js";

// La revisión acredita los precios vistos; no autoriza pedidos ni sustituye la sesión.
export function revisionCarrito(items, productos) {
  const lines = [...items]
    .sort((a, b) => a.productoId - b.productoId)
    .map((i) => {
      const p = productos.find((p) => p.id === i.productoId);
      let price = null;
      try {
        if (p?.activo) price = aCentavos(p.precio).toString();
      } catch {
        /* No cotizable. */
      }
      return [i.productoId, i.cantidad, price];
    });
  return createHmac("sha256", config.jwtSecret)
    .update(JSON.stringify(["carrito-v1", "ARS", lines]))
    .digest("hex");
}
