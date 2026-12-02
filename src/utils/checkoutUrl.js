// Compartido por backend y navegador: orígenes exactos y rutas oficiales para Argentina.
export function checkoutUrl(value) {
  try {
    if (typeof value !== "string") throw Error();
    const u = new URL(value);
    const hosts = [
      "www.mercadopago.com.ar",
      "sandbox.mercadopago.com.ar",
      "www.mercadopago.com",
      "sandbox.mercadopago.com",
    ];
    const ruta =
      u.pathname === "/checkout/v1/redirect" ||
      /^\/mla\/checkout\/(?:start|pay)\/?$/.test(u.pathname);
    if (
      u.protocol !== "https:" ||
      !hosts.includes(u.hostname) ||
      u.username ||
      u.password ||
      u.port ||
      u.hash ||
      !ruta
    )
      throw Error();
    return u.href;
  } catch {
    throw new Error("URL_CHECKOUT_INVALIDA");
  }
}
