const uuid = "[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}";
const patron = new RegExp(`^geb-demo-(${uuid})$`);
export function referenciaPago(value) {
  if (typeof value !== "string") throw new Error("REFERENCIA_PAGO_INVALIDA");
  const referencia = `geb-demo-${value}`;
  if (!patron.test(referencia)) throw new Error("REFERENCIA_PAGO_INVALIDA");
  return referencia;
}
export function extraerReferenciaPago(value) {
  return typeof value === "string" ? (patron.exec(value)?.[1] ?? null) : null;
}
