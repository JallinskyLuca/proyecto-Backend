import { storageDriver } from "./database.js";
export { checkoutUrl } from "../utils/checkoutUrl.js";
const boolean = (name) => {
  const value = process.env[name] ?? "false";
  if (!["true", "false"].includes(value))
    throw new Error(`${name} debe ser true o false.`);
  return value === "true";
};
const habilitado = boolean("MP_HABILITADO");
const confirmado = boolean("MP_ENTORNO_PRUEBA_CONFIRMADO");
const accessToken = process.env.MP_ACCESS_TOKEN?.trim() ?? "";
const webhookSecret = process.env.MP_WEBHOOK_SECRET?.trim() ?? "";
const collectorId = process.env.MP_COLLECTOR_ID?.trim() ?? "";
let origin = "";
if (habilitado) {
  if (
    process.env.APP_MODE !== "demo" ||
    storageDriver !== "postgres" ||
    process.env.PGDATABASE !== "tienda_backend_demo"
  )
    throw new Error("Mercado Pago solo se habilita en la base demo aislada.");
  if (
    !confirmado ||
    !accessToken ||
    webhookSecret.length < 16 ||
    !/^\d{1,24}$/.test(collectorId)
  )
    throw new Error(
      "Completá la configuración privada de Mercado Pago de prueba antes de habilitarla.",
    );
  try {
    const u = new URL(process.env.MP_PUBLIC_ORIGIN);
    if (
      u.protocol !== "https:" ||
      !u.hostname.endsWith(".trycloudflare.com") ||
      u.username ||
      u.password ||
      u.port ||
      u.pathname !== "/" ||
      u.search ||
      u.hash
    )
      throw Error();
    origin = u.origin;
  } catch {
    throw new Error(
      "MP_PUBLIC_ORIGIN debe ser el origen HTTPS del túnel temporal trycloudflare.com, sin rutas ni parámetros.",
    );
  }
}
export const mpConfig = Object.freeze({
  habilitado,
  accessToken,
  webhookSecret,
  collectorId,
  origin,
});
