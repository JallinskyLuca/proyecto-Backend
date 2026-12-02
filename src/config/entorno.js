import { storageDriver } from "./database.js";
import { mpConfig } from "./mercadopago.js";

const modo = process.env.APP_MODE ?? "local";
if (!["local", "demo"].includes(modo))
  throw new Error(
    "APP_MODE debe ser local o demo; las compras reales no están habilitadas.",
  );
if (
  modo === "demo" &&
  (storageDriver !== "postgres" ||
    process.env.PGDATABASE !== "tienda_backend_demo")
)
  throw new Error(
    "El modo demo requiere PostgreSQL y la base aislada tienda_backend_demo.",
  );

export const reservaMinutos = Number(process.env.RESERVA_MINUTOS ?? "15");
if (
  !/^[0-9]+$/.test(process.env.RESERVA_MINUTOS ?? "15") ||
  !Number.isInteger(reservaMinutos) ||
  reservaMinutos < 1 ||
  reservaMinutos > 60
)
  throw new Error("RESERVA_MINUTOS debe ser un entero entre 1 y 60.");

export const entorno = Object.freeze({
  modo,
  comprasHabilitadas: false,
  carritoPersistente: storageDriver === "postgres",
  pedidosHabilitados: modo === "demo" && storageDriver === "postgres",
  pagosPruebaHabilitados: mpConfig.habilitado,
  reservaMinutos,
  limites: { productos: 30, cantidad: 10 },
});
