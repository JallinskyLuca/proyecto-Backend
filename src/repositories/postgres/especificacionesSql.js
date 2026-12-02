export const fichaSql = `CASE WHEN pc.producto_id IS NULL THEN NULL ELSE pc.datos || jsonb_strip_nulls(jsonb_build_object('tipo',pc.tipo,'socket',pc.socket,'tipoMemoria',pc.tipo_memoria,'formatoMemoria',pc.formato_memoria,'capacidadGb',pc.capacidad_gb,'modulos',pc.modulos,'ranurasMemoria',pc.ranuras_memoria,'memoriaMaxGb',pc.memoria_max_gb,'demostracion',pc.demostracion)) END`;
export async function guardarFicha(client, productoId, ficha) {
  if (ficha === undefined) return;
  if (ficha === null) {
    await client.query("DELETE FROM componentes_pc WHERE producto_id=$1", [
      productoId,
    ]);
    return;
  }
  const core = [
    "tipo",
    "demostracion",
    ...(["procesador", "motherboard"].includes(ficha.tipo) ? ["socket"] : []),
    ...(["motherboard", "memoria"].includes(ficha.tipo)
      ? ["tipoMemoria", "formatoMemoria"]
      : []),
    ...(ficha.tipo === "memoria" ? ["capacidadGb", "modulos"] : []),
    ...(ficha.tipo === "motherboard" ? ["ranurasMemoria", "memoriaMaxGb"] : []),
  ];
  const datos = Object.fromEntries(
    Object.entries(ficha).filter(([key]) => !core.includes(key)),
  );
  const valor = (key) => (core.includes(key) ? ficha[key] : null);
  await client.query(
    `INSERT INTO componentes_pc(producto_id,tipo,socket,tipo_memoria,formato_memoria,capacidad_gb,modulos,ranuras_memoria,memoria_max_gb,demostracion,datos) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb) ON CONFLICT(producto_id) DO UPDATE SET tipo=excluded.tipo,socket=excluded.socket,tipo_memoria=excluded.tipo_memoria,formato_memoria=excluded.formato_memoria,capacidad_gb=excluded.capacidad_gb,modulos=excluded.modulos,ranuras_memoria=excluded.ranuras_memoria,memoria_max_gb=excluded.memoria_max_gb,demostracion=excluded.demostracion,datos=excluded.datos`,
    [
      productoId,
      ficha.tipo,
      valor("socket"),
      valor("tipoMemoria"),
      valor("formatoMemoria"),
      valor("capacidadGb"),
      valor("modulos"),
      valor("ranurasMemoria"),
      valor("memoriaMaxGb"),
      ficha.demostracion,
      JSON.stringify(datos),
    ],
  );
}
