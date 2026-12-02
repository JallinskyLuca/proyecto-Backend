import { readFile, writeFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import { parseEnv } from "node:util";
import pg from "pg";
import { obtenerConfiguracionPostgres } from "../src/config/database.js";
import { obtenerPool, cerrarPool } from "../src/config/pool.js";
import { migrar } from "../src/database/migraciones.js";
import { sembrarCatalogo } from "../src/database/sembrarCatalogo.js";
import { sembrarArmador } from "../src/database/sembrarArmador.js";

const database = "tienda_backend_demo",
  role = "geb_demo_app";
const config = obtenerConfiguracionPostgres();
const envFile = new URL("../.env.demo", import.meta.url);
let admin;
try {
  if (config.database === database)
    throw new Error(
      "Prepará la demo usando la configuración de administración del proyecto principal.",
    );
  let existing;
  try {
    existing = parseEnv(await readFile(envFile, "utf8"));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  if (
    existing &&
    (existing.PGDATABASE !== database ||
      existing.PGUSER !== role ||
      existing.APP_MODE !== "demo")
  )
    throw new Error(
      "El archivo .env.demo ya existe y no pertenece al entorno esperado; se conservó sin cambios.",
    );
  admin = new pg.Pool({ ...config, database: "postgres" });
  const exists = (
    await admin.query("SELECT 1 FROM pg_database WHERE datname=$1", [database])
  ).rowCount;
  if (exists && !existing)
    throw new Error(
      "La base demo ya existe sin su configuración local. No se modificó.",
    );
  if (!exists && existing)
    throw new Error(
      "Existe .env.demo pero falta su base. No se recreó automáticamente.",
    );
  const password = existing?.PGPASSWORD ?? randomBytes(32).toString("hex");
  const jwt = existing?.JWT_SECRET ?? randomBytes(48).toString("hex");
  if (!exists) {
    if (
      (await admin.query("SELECT 1 FROM pg_roles WHERE rolname=$1", [role]))
        .rowCount
    )
      throw new Error(
        "El rol de demostración ya existe; no se cambió su contraseña ni permisos.",
      );
    await admin.query(`CREATE DATABASE ${database}`);
    // Los identificadores son constantes; el secreto hexadecimal nunca se imprime.
    await admin.query(
      `CREATE ROLE ${role} LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION PASSWORD '${password}'`,
    );
    const encoded = (value) => JSON.stringify(String(value));
    await writeFile(
      envFile,
      [
        "# Generado por demo:prepare. Privado: no versionar ni compartir.",
        "APP_MODE=demo",
        "RESERVA_MINUTOS=15",
        "PORT=3012",
        "STORAGE_DRIVER=postgres",
        `PGHOST=${encoded(config.host)}`,
        `PGPORT=${config.port}`,
        `PGDATABASE=${database}`,
        `PGUSER=${role}`,
        `PGPASSWORD=${encoded(password)}`,
        `JWT_SECRET=${jwt}`,
        "",
      ].join("\n"),
      { flag: "wx", mode: 0o600 },
    );
  }
  process.env.PGDATABASE = database;
  const pool = obtenerPool();
  if (
    (await pool.query("SELECT current_database() AS name")).rows[0].name !==
    database
  )
    throw new Error("La conexión no es la base demo; operación cancelada.");
  if (
    exists &&
    (
      await pool.query(
        "SELECT shobj_description(oid,'pg_database') AS marker FROM pg_database WHERE datname=$1",
        [database],
      )
    ).rows[0].marker !== "GEB demo aislada"
  )
    throw new Error(
      "La base no tiene la marca de demostración; no se modificó.",
    );
  await admin.query(`COMMENT ON DATABASE ${database} IS 'GEB demo aislada'`);
  const migrations = await migrar();
  if (!exists) {
    await sembrarCatalogo();
    await sembrarArmador();
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query(
        "INSERT INTO movimientos_stock(producto_id,tipo,cantidad,motivo,stock_anterior,stock_resultante) SELECT id,'entrada',10,'Carga inicial ficticia del entorno demo',0,10 FROM productos WHERE activo AND stock=0",
      );
      await client.query(
        "UPDATE productos SET stock=10 WHERE activo AND stock=0",
      );
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }
  // El servidor demo usa un rol sin DDL ni acceso a contraseñas de otros entornos.
  await pool.query(`REVOKE CREATE ON SCHEMA public FROM PUBLIC`);
  await pool.query(`GRANT CONNECT ON DATABASE ${database} TO ${role}`);
  await pool.query(`GRANT USAGE ON SCHEMA public TO ${role}`);
  await pool.query(
    `REVOKE ALL ON productos,categorias,usuarios,sesiones,movimientos_stock,componentes_pc,configuraciones_guardadas,carritos,carrito_items FROM ${role}`,
  );
  await pool.query(
    `GRANT SELECT ON productos,categorias,usuarios,sesiones,movimientos_stock,componentes_pc,configuraciones_guardadas,carritos,carrito_items TO ${role}`,
  );
  await pool.query(
    `GRANT INSERT,UPDATE ON productos,categorias,usuarios,sesiones,componentes_pc,configuraciones_guardadas,carritos,carrito_items TO ${role}`,
  );
  await pool.query(`GRANT INSERT ON movimientos_stock TO ${role}`);
  await pool.query(
    `GRANT DELETE ON sesiones,componentes_pc,configuraciones_guardadas,carrito_items TO ${role}`,
  );
  await pool.query(`GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO ${role}`);
  await pool.query(
    `REVOKE ALL ON pedidos,pedido_items,reservas_stock FROM ${role}`,
  );
  await pool.query(
    `GRANT SELECT,INSERT ON pedidos,pedido_items,reservas_stock TO ${role}`,
  );
  await pool.query(
    `GRANT UPDATE (estado,actualizado_en) ON pedidos TO ${role}`,
  );
  await pool.query(`GRANT UPDATE (estado) ON reservas_stock TO ${role}`);
  await pool.query(
    `REVOKE ALL ON checkouts,pagos,webhook_eventos FROM ${role}`,
  );
  await pool.query(
    `GRANT SELECT,INSERT,UPDATE ON checkouts,pagos,webhook_eventos TO ${role}`,
  );
  const check = new pg.Pool({ ...config, database, user: role, password });
  try {
    await check.query("SELECT version FROM carritos LIMIT 0");
  } finally {
    await check.end();
  }
  console.log(
    `Demo preparada en PostgreSQL: ${migrations.length} migraciones nuevas. Usá npm run demo:start y abrí http://localhost:3012/catalogo/. No se copiaron cuentas ni sesiones; el stock principal se conservó.`,
  );
} catch (error) {
  console.error(
    error.code
      ? `No se pudo preparar la demo (${error.code}). La configuración privada no se imprimió.`
      : error.message,
  );
  process.exitCode = 1;
} finally {
  await cerrarPool();
  await admin?.end();
}
