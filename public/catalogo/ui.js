export const escapar = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ],
  );
const normalizar = (value) =>
  String(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
export const precio = (value) =>
  new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(value);
export const categoria = (value) =>
  ({
    perifericos: "Periféricos",
    electronica: "Electrónica",
    componentes: "Componentes",
  })[normalizar(value)] ?? value;
function ilustracion(nombre) {
  const n = normalizar(nombre);
  if (/auricular|headset/.test(n)) return "auriculares";
  if (/mouse|raton/.test(n)) return "mouse";
  if (/teclado/.test(n))
    return /compact|mini|60%/.test(n) ? "teclado-compacto" : "teclado";
  if (/arduino/.test(n)) return "arduino";
  if (/esp\s?32/.test(n)) return "esp32";
  if (/sensor/.test(n)) return "sensor";
  if (/ryzen|procesador|cpu|intel/.test(n)) return "procesador";
  if (/ram|memoria/.test(n) && !/vram/.test(n)) return "memoria";
  if (/rtx|gtx|grafica|radeon|vram/.test(n)) return "grafica";
  return "hero";
}
const icono = (name) =>
  `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${{ arrow: '<path d="M4 12h16m-6-6 6 6-6 6"/>', search: '<circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/>', info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7v.1"/>', retry: '<path d="M20 7v5h-5M4 17v-5h5"/><path d="M6 7a7 7 0 0 1 12-1l2 3M4 15l2 3a7 7 0 0 0 12-1"/>' }[name] ?? ""}</svg>`;

export const imagenesLocales = [
  "hero",
  "teclado",
  "teclado-compacto",
  "auriculares",
  "mouse",
  "arduino",
  "esp32",
  "sensor",
  "procesador",
  "memoria",
  "grafica",
  "almacenamiento",
  "motherboard",
  "fuente",
  "gabinete",
  "monitor",
  "conectividad",
  "protoboard",
  "cables",
  "rele",
  "pantalla",
  "multimetro",
  "soldador",
];
export const imagenProducto = (p) =>
  imagenesLocales.includes(p.imagen) ? p.imagen : ilustracion(p.nombre);
export function imagenUrlProducto(p) {
  const url = p.origen?.imagenes?.[0];
  try {
    const parsed = new URL(url);
    if (parsed.origin === "https://imagenes.compragamer.com")
      return parsed.href;
  } catch {}
  return `./assets/${imagenProducto(p)}.svg`;
}
export function notaOrigen(p) {
  if (p.origen?.tienda !== "compragamer") return "";
  const fecha = new Date(p.origen.consultadoEn).toLocaleDateString("es-AR");
  const url = p.origen.url;
  let link = "Compra Gamer";
  try {
    if (new URL(url).origin === "https://compragamer.com")
      link = `<a href="${escapar(url)}" target="_blank" rel="noopener noreferrer">Compra Gamer</a>`;
  } catch {}
  return `<p class="small muted">Referencia de ${link} · ${escapar(fecha)}. Precio por transferencia o depósito, sujeto a cambios. El stock mostrado es el inventario propio.</p>`;
}
export const saldoStock = (n) =>
  `${Number(n)} ${Number(n) === 1 ? "unidad" : "unidades"}`;
export function tarjeta(producto) {
  const name = escapar(producto.nombre),
    id = Number(producto.id);
  return `<article class="product-card"><button class="product-image-button" type="button" data-action="detail" data-id="${id}" aria-label="Ver ${name}"><img src="${escapar(imagenUrlProducto(producto))}" alt="${name}" width="600" height="440" loading="lazy" decoding="async"></button><div class="product-body"><p class="product-category">${escapar(categoria(producto.categoria))}</p><h3><button class="product-name" type="button" data-action="detail" data-id="${id}">${name}</button></h3><p class="product-price">${escapar(precio(producto.precio))}</p><p class="stock-label ${(producto.stockDisponible ?? producto.stock) > 0 ? "available" : ""}">${(producto.stockDisponible ?? producto.stock) > 0 ? "Disponible · " + saldoStock((producto.stockDisponible ?? producto.stock)) : "Sin stock registrado"}</p><button class="detail-button" type="button" data-action="detail" data-id="${id}">Ver producto ${icono("arrow")}</button><button type="button" class="button primary cart-add" data-cart-add="${id}" aria-label="Agregar ${name} al carrito">Agregar al carrito</button></div></article>`;
}

export function fila(producto) {
  const id = Number(producto.id);
  return `<tr class="${producto.activo ? "" : "inactive-row"}"><td class="admin-name-cell"><div class="admin-product"><img src="${escapar(imagenUrlProducto(producto))}" alt="" width="56" height="45"><div><strong>${escapar(producto.nombre)}</strong><small>${escapar(producto.sku)}</small></div></div></td><td>${escapar(categoria(producto.categoria))}</td><td class="admin-price">${escapar(precio(producto.precio))}</td><td>${Number(producto.stock)}</td><td><span class="product-status ${producto.activo ? "active" : ""}">${producto.activo ? "Activo" : "Inactivo"}</span></td><td class="admin-actions-cell"><div class="admin-actions"><button class="row-button" type="button" data-action="detail" data-id="${id}" aria-label="Ver ${escapar(producto.nombre)}">Ver</button><button class="row-button" type="button" data-action="edit" data-id="${id}">Editar</button><button class="row-button" type="button" data-action="price" data-id="${id}">Precio</button><button class="row-button" type="button" data-action="stock" data-id="${id}">Stock</button><button class="row-button ${producto.activo ? "delete" : ""}" type="button" data-action="${producto.activo ? "delete" : "reactivate"}" data-id="${id}">${producto.activo ? "Desactivar" : "Reactivar"}</button></div></td></tr>`;
}

export function estadoVacio({ error = false, filtered = false } = {}) {
  return `<div class="empty-state"><div class="empty-icon">${icono(error ? "retry" : "search")}</div><h3>${error ? "No pudimos cargar los productos" : filtered ? "No encontramos coincidencias" : "El catálogo está por estrenarse"}</h3><p>${error ? "Comprobá tu conexión o que el servidor esté disponible y volvé a intentar." : filtered ? "Probá con otro nombre o quitá algún filtro para ver más productos." : "Todavía no hay productos publicados. Volvé a visitarnos pronto."}</p>${error || filtered ? `<button class="button ${error ? "primary" : "secondary"}" type="button" data-action="${error ? "retry" : "clear"}">${error ? "Volver a intentar" : "Quitar filtros"}</button>` : ""}</div>`;
}
