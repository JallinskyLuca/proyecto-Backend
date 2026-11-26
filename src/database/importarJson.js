import { readFile } from "node:fs/promises";
import { obtenerPool } from "../config/pool.js";
import {
    validarId,
    validarProducto,
    normalizarEmail,
} from "../validators/validaciones.js";
import { ROLES } from "../utils/roles.js";
import { resolverCategoria } from "../repositories/postgres/catalogoSql.js";
import { guardarFicha } from "../repositories/postgres/especificacionesSql.js";
import path from "node:path";

export function validarImportacion(productos, usuarios) {
    if (!Array.isArray(productos) || !Array.isArray(usuarios))
        throw new Error("Ambos JSON deben contener listados");
    const idsProductos = new Set();
    const idsUsuarios = new Set();
    const emails = new Set();
    const validarIdentificador = (id, ids) => {
        if (!Number.isSafeInteger(id))
            throw new Error(
                "Los IDs de origen deben ser números enteros seguros",
            );
        validarId(String(id));
        if (ids.has(id))
            throw new Error("Hay IDs duplicados en los datos de origen");
        if (id === Number.MAX_SAFE_INTEGER)
            throw new Error(
                "El ID máximo no permite generar el siguiente identificador seguro",
            );
        ids.add(id);
        return id;
    };
    const productosValidados = productos.map((row) => {
        if (!row || typeof row !== "object" || Array.isArray(row))
            throw new Error("Producto de origen inválido");
        const { id, ...datos } = row;
        return {
            id: validarIdentificador(id, idsProductos),
            ...validarProducto(datos),
        };
    });
    const usuariosValidados = usuarios.map((row) => {
        if (!row || typeof row !== "object" || Array.isArray(row))
            throw new Error("Usuario de origen inválido");
        if (
            Object.keys(row).some(
                (key) => !["id", "email", "password", "rol"].includes(key),
            )
        )
            throw new Error(
                "Hay campos de usuario que la importación no reconoce",
            );
        const id = validarIdentificador(row.id, idsUsuarios);
        if (typeof row.email !== "string")
            throw new Error("Email de origen inválido");
        const email = normalizarEmail(row.email);
        if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email))
            throw new Error("Email de origen inválido");
        if (emails.has(email))
            throw new Error(
                "Hay emails duplicados después de normalizar; revisá los datos de origen",
            );
        emails.add(email);
        if (
            typeof row.password !== "string" ||
            !/^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/.test(row.password)
        )
            throw new Error(
                "La importación solo admite hashes bcrypt existentes, nunca contraseñas en texto plano",
            );
        const rounds = Number(row.password.slice(4, 6));
        if (rounds < 4 || rounds > 31)
            throw new Error("El hash bcrypt de origen tiene un costo inválido");
        const rol = row.rol ?? ROLES.USUARIO;
        if (!Object.values(ROLES).includes(rol))
            throw new Error("Rol de origen inválido");
        return { id, email, password: row.password, rol };
    });
    return { productos: productosValidados, usuarios: usuariosValidados };
}

export async function importarJson() {
    const [productos, usuarios] = await Promise.all(
        ["productos", "usuarios"].map(async (name) =>
            JSON.parse(
                await readFile(
                    process.env.JSON_DATA_DIR
                        ? path.join(process.env.JSON_DATA_DIR, `${name}.json`)
                        : new URL(`../data/${name}.json`, import.meta.url),
                    "utf8",
                ),
            ),
        ),
    );
    const data = validarImportacion(productos, usuarios);
    const client = await obtenerPool().connect();
    try {
        await client.query("BEGIN");
        await client.query("SELECT pg_advisory_xact_lock(1800251126)");
        await client.query(
            "LOCK TABLE productos, usuarios IN ACCESS EXCLUSIVE MODE",
        );
        const counts = await client.query(
            "SELECT (SELECT count(*) FROM productos) AS productos, (SELECT count(*) FROM usuarios) AS usuarios",
        );
        if (
            Number(counts.rows[0].productos) ||
            Number(counts.rows[0].usuarios)
        ) {
            throw new Error(
                "La importación requiere tablas de productos y usuarios vacías. No se sobrescribió ningún dato.",
            );
        }
        for (const row of data.productos) {
            const categoriaId = await resolverCategoria(client, row);
            await client.query(
                "INSERT INTO productos (id,nombre,categoria_id,precio,descripcion,marca,sku,imagen,activo) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)",
                [
                    row.id,
                    row.nombre,
                    categoriaId,
                    row.precio,
                    row.descripcion ?? "",
                    row.marca ?? "Sin especificar",
                    row.sku ?? `GEB-${String(row.id).padStart(6, "0")}`,
                    row.imagen ?? "hero",
                    row.activo ?? true,
                ],
            );
        }
        for (const row of data.productos)
            await guardarFicha(client, row.id, row.especificaciones);
        for (const row of data.usuarios)
            await client.query(
                "INSERT INTO usuarios (id, email, password, rol) VALUES ($1,$2,$3,$4)",
                [row.id, row.email, row.password, row.rol],
            );
        // Los nombres son constantes internas y los números ya fueron validados; no se interpolan entradas libres.
        for (const table of ["productos", "usuarios"]) {
            const next =
                data[table].reduce((max, row) => Math.max(max, row.id), 0) + 1;
            await client.query(
                `ALTER TABLE ${table} ALTER COLUMN id RESTART WITH ${next}`,
            );
        }
        await client.query("COMMIT");
        return {
            productos: data.productos.length,
            usuarios: data.usuarios.length,
        };
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
}
