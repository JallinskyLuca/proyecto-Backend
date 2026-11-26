import { readFile } from "node:fs/promises";
import { storageDriver } from "../config/database.js";
import { transaccion } from "./transaccion.js";
import { validarProducto } from "../validators/validaciones.js";
import { guardarFicha } from "../repositories/postgres/especificacionesSql.js";
import { resolverCategoria } from "../repositories/postgres/catalogoSql.js";
import {
    productosStore,
    categoriasStore,
    leerCatalogo,
    categoriaPara,
} from "../repositories/json/catalogoStore.js";
import { siguienteId } from "../repositories/json/store.js";
export async function sembrarArmador() {
    const base = JSON.parse(
        await readFile(
            new URL("../../database/seeds/productos.json", import.meta.url),
            "utf8",
        ),
    );
    const seed = JSON.parse(
        await readFile(
            new URL("../../database/seeds/armador.json", import.meta.url),
            "utf8",
        ),
    );
    const ejemplos = seed.map((e) => {
        const producto = e.producto ?? base.find((p) => p.sku === e.sku);
        if (!producto)
            throw new Error("Falta un producto de referencia del armador");
        const { id, ...datos } = producto;
        return validarProducto({
            ...datos,
            sku: e.sku,
            especificaciones: e.especificaciones,
        });
    });
    if (storageDriver === "postgres")
        return transaccion(async (client) => {
            await client.query("SELECT pg_advisory_xact_lock(1800251126)");
            let productosAgregados = 0,
                fichasAgregadas = 0,
                omitidos = 0;
            for (const p of ejemplos) {
                let actual = (
                    await client.query(
                        "SELECT id,nombre FROM productos WHERE sku=$1 FOR UPDATE",
                        [p.sku],
                    )
                ).rows[0];
                if (actual && actual.nombre !== p.nombre) {
                    omitidos++;
                    continue;
                }
                if (!actual) {
                    const categoriaId = await resolverCategoria(client, p);
                    actual = (
                        await client.query(
                            "INSERT INTO productos(nombre,categoria_id,precio,descripcion,marca,sku,imagen) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id",
                            [
                                p.nombre,
                                categoriaId,
                                p.precio,
                                p.descripcion ?? "",
                                p.marca ?? "GEB Demo",
                                p.sku,
                                p.imagen ?? "hero",
                            ],
                        )
                    ).rows[0];
                    productosAgregados++;
                }
                if (
                    !(
                        await client.query(
                            "SELECT 1 FROM componentes_pc WHERE producto_id=$1",
                            [actual.id],
                        )
                    ).rowCount
                ) {
                    await guardarFicha(client, actual.id, p.especificaciones);
                    await client.query(
                        "UPDATE productos SET actualizado_en=clock_timestamp() WHERE id=$1",
                        [actual.id],
                    );
                    fichasAgregadas++;
                }
            }
            return { productosAgregados, fichasAgregadas, omitidos };
        });
    const { rows, categorias } = leerCatalogo();
    let productosAgregados = 0,
        fichasAgregadas = 0,
        omitidos = 0;
    for (const p of ejemplos) {
        let actual = rows.find((r) => r.sku === p.sku);
        if (actual && actual.nombre !== p.nombre) {
            omitidos++;
            continue;
        }
        if (!actual) {
            const c = categoriaPara(p, categorias);
            actual = {
                ...p,
                especificaciones: null,
                id: siguienteId(rows),
                categoriaId: c.id,
                categoria: c.nombre,
                activo: true,
                stock: 0,
                creadoEn: new Date().toISOString(),
                actualizadoEn: new Date().toISOString(),
            };
            rows.push(actual);
            productosAgregados++;
        }
        if (!actual.especificaciones) {
            actual.especificaciones = p.especificaciones;
            actual.actualizadoEn = new Date().toISOString();
            fichasAgregadas++;
        }
    }
    categoriasStore.guardar(categorias);
    productosStore.guardar(rows);
    return { productosAgregados, fichasAgregadas, omitidos };
}
