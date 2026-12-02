import pg from "pg";
import { obtenerConfiguracionPostgres, storageDriver } from "./database.js";

let pool;
export function obtenerPool() {
  if (!pool) {
    pool = new pg.Pool(obtenerConfiguracionPostgres());
    pool.on("error", (error) =>
      console.error(
        "Error de conexión PostgreSQL:",
        error.code ?? "CONNECTION_ERROR",
      ),
    );
  }
  return pool;
}

export async function cerrarPool() {
  if (pool) {
    await pool.end();
    pool = undefined;
  }
}

export async function verificarAlmacenamiento() {
  if (storageDriver === "postgres") {
    await obtenerPool().query("SELECT id FROM productos LIMIT 0");
    await obtenerPool().query("SELECT id FROM usuarios LIMIT 0");
    await obtenerPool().query(
      "SELECT categoria_id, sku, stock FROM productos LIMIT 0",
    );
    await obtenerPool().query("SELECT id_hash FROM sesiones LIMIT 0");
    await obtenerPool().query("SELECT id FROM movimientos_stock LIMIT 0");
    await obtenerPool().query("SELECT producto_id FROM componentes_pc LIMIT 0");
    await obtenerPool().query("SELECT datos FROM componentes_pc LIMIT 0");
    await obtenerPool().query(
      "SELECT id FROM configuraciones_guardadas LIMIT 0",
    );
    await obtenerPool().query(
      "SELECT usuario_id, version FROM carritos LIMIT 0",
    );
    await obtenerPool().query(
      "SELECT producto_id, cantidad FROM carrito_items LIMIT 0",
    );
    await obtenerPool().query(
      "SELECT id,estado,referencia_pago FROM pedidos LIMIT 0",
    );
    await obtenerPool().query("SELECT pedido_id,orden_id FROM checkouts LIMIT 0");
    await obtenerPool().query("SELECT pedido_id FROM pagos LIMIT 0");
    await obtenerPool().query("SELECT recurso_id FROM webhook_eventos LIMIT 0");
    await obtenerPool().query("SELECT pedido_id FROM pedido_items LIMIT 0");
    await obtenerPool().query(
      "SELECT pedido_id,vence_en FROM reservas_stock LIMIT 0",
    );
  }
}
