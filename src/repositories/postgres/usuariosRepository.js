import { obtenerPool } from "../../config/pool.js";
import { transaccion } from "../../database/transaccion.js";
const mapear = (row) =>
    row
        ? {
              id: Number(row.id),
              email: row.email,
              password: row.password,
              rol: row.rol,
          }
        : null;
const uno = async (sql, values) =>
    mapear((await obtenerPool().query(sql, values)).rows[0]);

export default {
    obtenerPorId: (id) =>
        uno("SELECT id, email, password, rol FROM usuarios WHERE id=$1", [id]),
    obtenerPorEmail: (email) =>
        uno(
            "SELECT id, email, password, rol FROM usuarios WHERE lower(btrim(email))=$1",
            [email],
        ),
    async crear(datos) {
        try {
            return await uno(
                "INSERT INTO usuarios (email, password, rol) VALUES ($1, $2, $3) RETURNING *",
                [datos.email, datos.password, datos.rol],
            );
        } catch (error) {
            if (
                error.code === "23505" &&
                error.constraint === "usuarios_email_normalizado"
            )
                error.code = "EMAIL_DUPLICADO";
            throw error;
        }
    },
    crearSesion: (id, passwordEsperada, s) =>
        transaccion(async (client) => {
            const user = (
                await client.query(
                    "SELECT password FROM usuarios WHERE id=$1 FOR UPDATE",
                    [id],
                )
            ).rows[0];
            if (!user || user.password !== passwordEsperada) return false;
            await client.query(
                "DELETE FROM sesiones WHERE usuario_id=$1 AND vence_en<=now()",
                [id],
            );
            await client.query(
                "INSERT INTO sesiones(id_hash,usuario_id,vence_en) VALUES ($1,$2,$3)",
                [s.idHash, id, s.venceEn],
            );
            return true;
        }),
    async sesionValida(id, hash) {
        return Boolean(
            (
                await obtenerPool().query(
                    "SELECT 1 FROM sesiones WHERE id_hash=$1 AND usuario_id=$2 AND revocado_en IS NULL AND vence_en>now()",
                    [hash, id],
                )
            ).rowCount,
        );
    },
    async revocarSesion(id, hash) {
        await obtenerPool().query(
            "UPDATE sesiones SET revocado_en=now() WHERE id_hash=$1 AND usuario_id=$2 AND revocado_en IS NULL",
            [hash, id],
        );
    },
    cambiarPassword: (id, passwordEsperada, hash) =>
        transaccion(async (client) => {
            if (
                !(
                    await client.query(
                        "UPDATE usuarios SET password=$3 WHERE id=$1 AND password=$2 RETURNING id",
                        [id, passwordEsperada, hash],
                    )
                ).rowCount
            )
                return false;
            await client.query(
                "UPDATE sesiones SET revocado_en=now() WHERE usuario_id=$1 AND revocado_en IS NULL",
                [id],
            );
            return true;
        }),
    cambiarRol: (email, rol) =>
        uno(
            "UPDATE usuarios SET rol=$2 WHERE lower(btrim(email))=$1 RETURNING *",
            [email, rol],
        ),
};
