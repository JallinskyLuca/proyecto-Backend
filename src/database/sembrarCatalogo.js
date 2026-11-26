import { readFile } from "node:fs/promises";
import { validarImportacion } from "./importarJson.js";
import { transaccion } from "./transaccion.js";
import { resolverCategoria } from "../repositories/postgres/catalogoSql.js";
import {
    productosStore,
    categoriasStore,
    leerCatalogo,
    categoriaPara,
} from "../repositories/json/catalogoStore.js";
import { storageDriver } from "../config/database.js";
import { siguienteId } from "../repositories/json/store.js";

export async function sembrarCatalogo() {
    const { productos } = validarImportacion(
        JSON.parse(
            await readFile(
                new URL("../../database/seeds/productos.json", import.meta.url),
                "utf8",
            ),
        ),
        [],
    );
    if (storageDriver === "postgres")
        return transaccion(async (client) => {
            await client.query("SELECT pg_advisory_xact_lock(1800251126)");
            let agregados = 0,
                completados = 0;
            for (const p of productos) {
                const actual = (
                    await client.query(
                        "SELECT id,nombre FROM productos WHERE sku=$1 FOR UPDATE",
                        [p.sku],
                    )
                ).rows[0];
                if (actual) {
                    if (actual.nombre !== p.nombre) continue;
                    const result = await client.query(
                        "UPDATE productos SET descripcion=CASE WHEN descripcion='' THEN $2 ELSE descripcion END, marca=CASE WHEN marca='Sin especificar' THEN $3 ELSE marca END, imagen=CASE WHEN imagen='hero' THEN $4 ELSE imagen END, actualizado_en=clock_timestamp() WHERE id=$1 AND ((descripcion='' AND $2<>'') OR (marca='Sin especificar' AND $3<>'Sin especificar') OR (imagen='hero' AND $4<>'hero'))",
                        [actual.id, p.descripcion, p.marca, p.imagen],
                    );
                    completados += result.rowCount;
                    continue;
                }
                const categoriaId = await resolverCategoria(client, p);
                await client.query(
                    "INSERT INTO productos(nombre,categoria_id,precio,descripcion,marca,sku,imagen) VALUES ($1,$2,$3,$4,$5,$6,$7)",
                    [
                        p.nombre,
                        categoriaId,
                        p.precio,
                        p.descripcion,
                        p.marca,
                        p.sku,
                        p.imagen,
                    ],
                );
                agregados++;
            }
            return { agregados, completados };
        });
    const { rows, categorias } = leerCatalogo();
    let agregados = 0,
        completados = 0;
    for (const p of productos) {
        const actual = rows.find((r) => r.sku === p.sku);
        if (actual) {
            if (actual.nombre !== p.nombre) continue;
            let changed = false;
            for (const [key, empty] of [
                ["descripcion", ""],
                ["marca", "Sin especificar"],
                ["imagen", "hero"],
            ])
                if (actual[key] === empty && actual[key] !== p[key]) {
                    actual[key] = p[key];
                    changed = true;
                }
            if (changed) {
                actual.actualizadoEn = new Date().toISOString();
                completados++;
            }
        } else {
            const c = categoriaPara(p, categorias);
            const { id, ...datos } = p;
            rows.push({
                ...datos,
                id: siguienteId(rows),
                categoriaId: c.id,
                stock: 0,
                creadoEn: new Date().toISOString(),
                actualizadoEn: new Date().toISOString(),
            });
            agregados++;
        }
    }
    categoriasStore.guardar(categorias);
    productosStore.guardar(rows);
    return { agregados, completados };
}
