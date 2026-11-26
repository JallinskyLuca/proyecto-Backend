import { obtenerPool } from "../config/pool.js";
export async function transaccion(work) {
    const client = await obtenerPool().connect();
    try {
        await client.query("BEGIN");
        const result = await work(client);
        await client.query("COMMIT");
        return result;
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
}
