import { mkdir, readFile, writeFile, stat } from "node:fs/promises";
import { parseArgs } from "node:util";
import { createHash } from "node:crypto";
import { recursosCompraGamer, prepararCompraGamer } from "../src/database/compraGamer.js";
import { validarProducto } from "../src/validators/validaciones.js";
import { crearRespaldo } from "../src/database/respaldos.js";
import { migrar } from "../src/database/migraciones.js";
import { transaccion } from "../src/database/transaccion.js";
import { resolverCategoria } from "../src/repositories/postgres/catalogoSql.js";
import { guardarFicha } from "../src/repositories/postgres/especificacionesSql.js";
import { cerrarPool, obtenerPool } from "../src/config/pool.js";
import { storageDriver } from "../src/config/database.js";

const directory = new URL("../.local-data/compragamer/", import.meta.url);
const prepared = new URL("catalogo.json", directory);
const pausa = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const fileFor = (resource) => new URL(resource.replaceAll("/", "-") + ".json", directory);
async function descargar() {
  await mkdir(directory, { recursive: true });
  const consultadoEn = new Date().toISOString();
  for (const resource of Object.values(recursosCompraGamer)) {
    const url = "https://static.compragamer.com/" + resource;
    let body;
    for (let attempt = 0; attempt < 3; attempt++) {
      const response = await fetch(url, { signal: AbortSignal.timeout(45000), headers: { Accept: "application/json" } });
      if (response.ok) { body = await response.text(); break; }
      if (response.status < 500 || attempt === 2) throw new Error(`La fuente pública respondió HTTP ${response.status}: ${resource}. No se modificó la base.`);
      await pausa(1000 * (attempt + 1));
    }
    const json = JSON.parse(body);
    if (!Array.isArray(json) || !json.length) throw new Error(`Fuente inválida: ${resource}`);
    await writeFile(fileFor(resource), body);
    console.log(`${resource}: ${json.length} registros`);
    await pausa(250);
  }
  await writeFile(new URL("captura.json", directory), JSON.stringify({ consultadoEn }, null, 2));
  await preparar();
}
async function preparar() {
  const datos = {};
  for (const [key, resource] of Object.entries(recursosCompraGamer)) datos[key] = JSON.parse(await readFile(fileFor(resource), "utf8"));
  // También permite preparar una descarga manual de esos mismos recursos públicos.
  let consultadoEn;
  try { consultadoEn = JSON.parse(await readFile(new URL("captura.json", directory), "utf8")).consultadoEn; }
  catch (error) { if (error.code !== "ENOENT") throw error; consultadoEn = (await stat(fileFor("productos"))).mtime.toISOString(); }
  const catalogo = prepararCompraGamer(datos, consultadoEn);
  await writeFile(prepared, JSON.stringify(catalogo, null, 2));
  console.log(JSON.stringify({ ...catalogo.resumen, fichasPendientes: catalogo.resumen.fichasPendientes.length, omitidos: catalogo.resumen.omitidos.length }, null, 2));
}
async function importar(reemplazar) {
  if (!reemplazar) throw new Error("Usar importar --reemplazar para reemplazar el catálogo con respaldo automático.");
  if (storageDriver !== "postgres") throw new Error("Este reemplazo requiere STORAGE_DRIVER=postgres; no cambia la copia JSON alternativa.");
  const contents = await readFile(prepared, "utf8"), catalogo = JSON.parse(contents);
  if (catalogo.version !== 1 || catalogo.fuente !== "compragamer" || !catalogo.productos?.length) throw new Error("Prepará un catálogo válido antes de importar");
  const ids = new Set();
  const productos = catalogo.productos.map(({ origen, ...body }) => {
    const p = validarProducto(body);
    if (origen?.tienda !== "compragamer" || !Number.isSafeInteger(origen.id) || origen.id < 1 || p.sku !== `CG-${origen.id}` || ids.has(origen.id)) throw new Error("Identidad de origen inválida o repetida");
    if (new URL(origen.url).origin !== "https://compragamer.com" || !Number.isFinite(Date.parse(origen.consultadoEn)) || !Array.isArray(origen.imagenes) || origen.imagenes.some((s) => new URL(s).origin !== "https://imagenes.compragamer.com")) throw new Error("Procedencia inválida");
    ids.add(origen.id);
    return { ...p, origen };
  });
  const respaldo = await crearRespaldo();
  console.log(`Respaldo previo: ${respaldo}`);
  await migrar();
  const resultado = await transaccion(async (client) => {
    await client.query("SELECT pg_advisory_xact_lock(1800251126)");
    await client.query("SET LOCAL lock_timeout = '10s'");
    await client.query("LOCK TABLE productos, categorias, componentes_pc, movimientos_stock, configuraciones_guardadas IN SHARE ROW EXCLUSIVE MODE");
    // Las selecciones guardadas contienen IDs dentro de JSON; no se reasignan a otros productos.
    const guardadas = Number((await client.query("SELECT count(*) AS total FROM configuraciones_guardadas")).rows[0].total);
    if (guardadas) throw new Error("Hay PCs guardadas que referencian el catálogo. Se conserva todo; revisá sus referencias antes de reemplazar.");
    const anteriores = Number((await client.query("SELECT count(*) AS total FROM productos")).rows[0].total);
    // Se preserva cada fila con todos sus campos, IDs y relaciones antes de retirarla del catálogo activo.
    const archivo = (await client.query(`INSERT INTO catalogos_anteriores(motivo,respaldo,datos)
      SELECT 'Reemplazo por captura de Compra Gamer', $1, jsonb_build_object(
        'productos', COALESCE((SELECT jsonb_agg(to_jsonb(p) ORDER BY p.id) FROM productos p),'[]'::jsonb),
        'categorias', COALESCE((SELECT jsonb_agg(to_jsonb(c) ORDER BY c.id) FROM categorias c),'[]'::jsonb),
        'componentes_pc', COALESCE((SELECT jsonb_agg(to_jsonb(f) ORDER BY f.producto_id) FROM componentes_pc f),'[]'::jsonb),
        'movimientos_stock', COALESCE((SELECT jsonb_agg(to_jsonb(m) ORDER BY m.id) FROM movimientos_stock m),'[]'::jsonb)
      ) RETURNING id,jsonb_array_length(datos->'productos') AS productos,jsonb_array_length(datos->'movimientos_stock') AS movimientos`, [respaldo])).rows[0];
    if (archivo.productos !== anteriores) throw new Error("No se pudo preservar el catálogo anterior");
    const retirados = (await client.query("DELETE FROM movimientos_stock")).rowCount;
    if (retirados !== archivo.movimientos) throw new Error("No se pudo preservar todo el historial; se revierte el reemplazo");
    await client.query("DELETE FROM componentes_pc");
    await client.query("DELETE FROM productos");
    await client.query("DELETE FROM categorias");
    // Se mantienen las secuencias: un ID antiguo nunca se reutiliza para otro modelo.
    const categorias = new Map();
    let fichas = 0;
    for (const p of productos) {
      if (!categorias.has(p.categoria)) categorias.set(p.categoria, await resolverCategoria(client, p));
      const id = (await client.query("INSERT INTO productos(nombre,categoria_id,precio,descripcion,marca,sku,imagen,activo,stock,origen) VALUES($1,$2,$3,$4,$5,$6,$7,$8,0,$9::jsonb) RETURNING id", [p.nombre, categorias.get(p.categoria), p.precio, p.descripcion, p.marca, p.sku, p.imagen, p.activo, JSON.stringify(p.origen)])).rows[0].id;
      if (p.especificaciones) { await guardarFicha(client, id, p.especificaciones); fichas++; }
    }
    const count = Number((await client.query("SELECT count(*) AS total FROM productos")).rows[0].total);
    if (count !== productos.length) throw new Error("El conteo final no coincide; se revierte el reemplazo");
    return { anteriores, importados: count, categorias: categorias.size, fichas,
      archivoAnteriorId: Number(archivo.id), movimientosArchivados: archivo.movimientos };
  });
  const report = { ...resultado, respaldo, consultadoEn: catalogo.consultadoEn, importadoEn: new Date().toISOString(), sha256: createHash("sha256").update(contents).digest("hex") };
  console.log(JSON.stringify(report, null, 2));
  await writeFile(new URL("ultima-importacion.json", directory), JSON.stringify(report, null, 2));
}
async function historial() {
  if (storageDriver !== "postgres") throw new Error("El archivo histórico está en PostgreSQL");
  const { rows } = await obtenerPool().query(`SELECT id,archivado_en,motivo,
    jsonb_array_length(datos->'productos') AS productos,
    jsonb_array_length(datos->'movimientos_stock') AS movimientos
    FROM catalogos_anteriores ORDER BY id DESC`);
  console.log(JSON.stringify(rows, null, 2));
}
try {
  const { positionals, values } = parseArgs({ allowPositionals: true, options: { reemplazar: { type: "boolean", default: false } } });
  if (positionals.length !== 1) throw new Error("Usar descargar, preparar, historial o importar --reemplazar");
  if (positionals[0] === "descargar" && !values.reemplazar) await descargar();
  else if (positionals[0] === "preparar" && !values.reemplazar) await preparar();
  else if (positionals[0] === "importar") await importar(values.reemplazar);
  else if (positionals[0] === "historial" && !values.reemplazar) await historial();
  else throw new Error("Usar descargar, preparar, historial o importar --reemplazar");
} catch (error) {
  console.error(error.message);
  if (error.details) console.error(JSON.stringify(error.details));
  process.exitCode = 1;
} finally { await cerrarPool(); }
