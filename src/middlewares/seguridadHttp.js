import { randomUUID } from "node:crypto";
import { rateLimit } from "express-rate-limit";
import ApiError from "../utils/ApiError.js";

const locales = new Set(["localhost", "127.0.0.1", "[::1]"]);
const lectura = new Set(["GET", "HEAD", "OPTIONS"]);

// El puerto real del socket permite usar también servidores temporales de revisión.
function origenLocal(req) {
  try {
    const host = req.get("host");
    if (!host || /[\s,\\]/.test(host)) return null;
    const u = new URL(`http://${host}`);
    if (!locales.has(u.hostname) || u.username || u.password ||
        u.pathname !== "/" || u.search || u.hash ||
        Number(u.port || 80) !== req.socket.localPort) return null;
    return u.origin;
  } catch { return null; }
}

export function cabecerasSeguras(req, res, next) {
  req.requestId = randomUUID();
  res.set({
    "X-Request-Id": req.requestId,
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "same-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
    "Content-Security-Policy": "default-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
  });
  if (/^\/api(?:\/|$)/i.test(req.path)) res.set("Cache-Control", "no-store");
  next();
}

export function protegerHost({ origenPublico = "" } = {}) {
  const publicHost = origenPublico ? new URL(origenPublico).host : null;
  return (req, res, next) => {
    const local = origenLocal(req);
    const origin = local ?? (publicHost && req.get("host") === publicHost ? origenPublico : null);
    if (!origin) {
      res.locals.seguridadMotivo = "HOST_NO_PERMITIDO";
      throw new ApiError(403, "Accedé mediante la dirección local configurada");
    }
    res.locals.origenPermitido = origin;
    next();
  };
}

export function protegerSolicitudApi(req, res, next) {
  res.set("Cache-Control", "no-store");
  res.vary("Origin");
  res.vary("Sec-Fetch-Site");
  const origin = req.get("origin");
  // Postman y Webhooks sin Origin siguen permitidos; Bearer/HMAC son sus credenciales.
  if ((origin && origin !== res.locals.origenPermitido) ||
      (!lectura.has(req.method) && ["cross-site", "same-site"].includes(req.get("sec-fetch-site")))) {
    res.locals.seguridadMotivo = "ORIGEN_NO_PERMITIDO";
    throw new ApiError(403, "La API solo admite solicitudes del mismo origen o clientes locales");
  }
  const tieneCuerpo = Number(req.get("content-length") ?? 0) > 0 ||
    req.get("transfer-encoding") || req.get("content-type");
  if (tieneCuerpo && !req.is("application/json")) {
    res.locals.seguridadMotivo = "TIPO_DE_CUERPO_NO_PERMITIDO";
    throw new ApiError(415, "Enviar el cuerpo con Content-Type: application/json");
  }
  next();
}

export const limiteApi = rateLimit({
  windowMs: 60000, limit: 300, standardHeaders: "draft-8", legacyHeaders: false,
  handler: (req, res, next) => next(new ApiError(429, "Demasiadas consultas a la API. Esperá un minuto y reintentá.")),
});

export function registrarSeguridad(req, res, next) {
  const auth = /^\/api\/auth(?:\/|$)/i.test(req.path);
  res.once("finish", () => {
    const fallo = res.statusCode >= 400;
    if (!fallo && !auth) return;
    // Solo constantes de rutas y códigos: nunca URL, query, cuerpos ni cabeceras del cliente.
    console.info(JSON.stringify({ evento: "seguridad_http", solicitud: req.requestId,
      metodo: req.method, ruta: typeof req.route?.path === "string" ? req.route.path : null,
      estado: res.statusCode, usuario: req.usuario?.id ?? null,
      ...(res.locals.seguridadMotivo ? { motivo: res.locals.seguridadMotivo } : {}),
    }));
  });
  next();
}
