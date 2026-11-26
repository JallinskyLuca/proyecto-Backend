export const fichaSql = `CASE WHEN pc.producto_id IS NULL THEN NULL ELSE jsonb_strip_nulls(jsonb_build_object('tipo',pc.tipo,'socket',pc.socket,'tipoMemoria',pc.tipo_memoria,'formatoMemoria',pc.formato_memoria,'capacidadGb',pc.capacidad_gb,'modulos',pc.modulos,'ranurasMemoria',pc.ranuras_memoria,'memoriaMaxGb',pc.memoria_max_gb,'demostracion',pc.demostracion)) END`;
export async function guardarFicha(client, productoId, ficha) {
    if (ficha === undefined) return;
    if (ficha === null) {
        await client.query("DELETE FROM componentes_pc WHERE producto_id=$1", [
            productoId,
        ]);
        return;
    }
    await client.query(
        `INSERT INTO componentes_pc(producto_id,tipo,socket,tipo_memoria,formato_memoria,capacidad_gb,modulos,ranuras_memoria,memoria_max_gb,demostracion) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) ON CONFLICT(producto_id) DO UPDATE SET tipo=excluded.tipo,socket=excluded.socket,tipo_memoria=excluded.tipo_memoria,formato_memoria=excluded.formato_memoria,capacidad_gb=excluded.capacidad_gb,modulos=excluded.modulos,ranuras_memoria=excluded.ranuras_memoria,memoria_max_gb=excluded.memoria_max_gb,demostracion=excluded.demostracion`,
        [
            productoId,
            ficha.tipo,
            ficha.socket ?? null,
            ficha.tipoMemoria ?? null,
            ficha.formatoMemoria ?? null,
            ficha.capacidadGb ?? null,
            ficha.modulos ?? null,
            ficha.ranurasMemoria ?? null,
            ficha.memoriaMaxGb ?? null,
            ficha.demostracion,
        ],
    );
}
