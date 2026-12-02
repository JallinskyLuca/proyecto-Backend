import { PDFDocument } from "pdfkit";
import { fileURLToPath } from "node:url";
import { aCentavos } from "../utils/importes.js";

const assets = (name) => fileURLToPath(new URL(`./assets/${name}`, import.meta.url));
const logo = fileURLToPath(new URL("../../public/catalogo/assets/branding/favicon-geb.png", import.meta.url));
const C = { navy: "#15334E", blue: "#1473E6", teal: "#008A91", ink: "#203B52", muted: "#617487", line: "#DCE5EE", pale: "#F3F7FA", mint: "#EAF6F4", amber: "#FFF4DE" };
const labels = { procesador: "Procesador", motherboard: "Motherboard", memoria: "Memoria RAM", grafica: "Placa de video", almacenamiento: "Almacenamiento", gabinete: "Gabinete", fuente: "Fuente", refrigeracion: "Refrigeración", coolerIncluido: "Cooler incluido" };
const M = 51, W = 493.28, BOTTOM = 748;
export const limpiarTexto = (value) => String(value ?? "").normalize("NFC")
  .replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, " ")
  .replace(/[\u2010-\u2015]/g, "-").replace(/\s+/g, " ").trim();
export function dineroPdf(value) {
  const cents = aCentavos(value);
  return `$ ${(cents / 100n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".")},${String(cents % 100n).padStart(2, "0")}`;
}
export const fechaPdf = (value) => new Intl.DateTimeFormat("es-AR", {
  timeZone: "America/Argentina/Buenos_Aires", dateStyle: "short", timeStyle: "short", hourCycle: "h23",
}).format(new Date(value));

// Plantilla propia: solo texto estructurado y recursos locales; nunca HTML ni imágenes remotas.
export function generarDocumento(model) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", autoFirstPage: false, bufferPages: true,
      margins: { top: M, bottom: 51, left: M, right: M }, compress: true,
      info: { Title: `${model.titulo} | GEB Hardware`, Author: "GEB Hardware", Subject: model.referencia, Creator: "GEB Hardware" } });
    const chunks = [];
    let bytes = 0, pages = 0, y = 0;
    doc.on("data", (chunk) => {
      bytes += chunk.length;
      if (bytes > 3 * 1024 * 1024) { doc.destroy(); reject(Error("PDF_LIMITE")); }
      else chunks.push(chunk);
    });
    doc.once("error", reject);
    doc.once("end", () => resolve(Buffer.concat(chunks)));
    try {
      doc.registerFont("regular", assets("Manrope-Regular.ttf"));
      doc.registerFont("bold", assets("Manrope-Bold.ttf"));
      const font = (size = 9, bold = false, color = C.ink) => doc.font(bold ? "bold" : "regular").fontSize(size).fillColor(color);
      const text = (value, x, top, width, options = {}) => doc.text(limpiarTexto(value), x, top, { width, lineGap: 2, ...options });
      const height = (value, width, size = 9, bold = false) => {
        font(size, bold);
        return doc.heightOfString(limpiarTexto(value), { width, lineGap: 2 });
      };
      const fit = (value, x, top, width, size = 9, color = C.ink, bold = false) => {
        font(size, bold, color);
        while (doc.widthOfString(value) > width && size > 6.5) font(size -= 0.25, bold, color);
        doc.text(value, x, top, { width, align: "right", lineBreak: false });
      };
      function page(continuation = false) {
        if (++pages > 12) throw Error("PDF_LIMITE");
        doc.addPage();
        doc.roundedRect(M, 43, 43, 43, 8).fill("#0A1823");
        doc.image(logo, M + 5, 48, { fit: [33, 33], align: "center", valign: "center" });
        font(21, true, C.navy); text("GEB", 106, 43, 160);
        font(8, true, C.teal); text("HARDWARE", 107, 72, 180, { characterSpacing: 2.3 });
        font(8, true, C.navy); text(model.referencia, 320, 46, M + W - 320, { align: "right" });
        font(7.6, false, C.muted); text(`Emitido ${fechaPdf(model.emitidoEn)}`, 308, 63, M + W - 308, { align: "right" });
        font(7.3, false, C.muted); text("Hora de Argentina | ARS", 308, 78, M + W - 308, { align: "right" });
        doc.moveTo(M, 102).lineTo(M + W, 102).lineWidth(1).stroke(C.line);
        doc.moveTo(M, 102).lineTo(M + 72, 102).lineWidth(3).stroke(C.teal);
        if (continuation) {
          font(13, true); text(`${model.titulo} - continuación`, M, 122, W);
          y = 158;
        } else {
          font(23, true, C.navy); text(model.titulo, M, 120, W);
          font(9, false, C.muted); text(model.subtitulo, M, 156, W);
          y = 180;
          doc.roundedRect(M, y, W, 44, 6).fill(model.alerta ? C.amber : C.mint);
          font(9, true, C.navy); text(model.estado, M + 13, y + 9, W - 26);
          font(8, false, C.muted); text(model.contexto, M + 13, y + 25, W - 26);
          y = 244;
        }
      }
      function ensure(space) { if (y + space > BOTTOM) page(true); }
      function tableHeader() {
        ensure(48);
        font(9, true, C.teal); text(model.tablaTitulo, M, y, W);
        y += 22;
        doc.roundedRect(M, y, W, 24, 4).fill(C.navy);
        font(7.5, true, "#FFFFFF");
        text("PRODUCTO / COMPONENTE", M + 10, y + 7, 220);
        text("CANT.", M + 237, y + 7, 33, { align: "center" });
        text("PRECIO UNITARIO", M + 278, y + 7, 100, { align: "right" });
        text("SUBTOTAL", M + 388, y + 7, 95, { align: "right" });
        y += 24;
      }
      page();
      tableHeader();
      model.items.forEach((item, index) => {
        const title = limpiarTexto(item.nombre), note = limpiarTexto(item.nota);
        const titleH = height(title, 219, 9.2, true), noteH = height(note, 219, 7.4);
        const rowH = Math.max(68, 28 + titleH + noteH + 7);
        if (y + rowH > BOTTOM) { page(true); tableHeader(); }
        if (rowH > 500) throw Error("PDF_LIMITE");
        if (index % 2 === 0 || item.incluido) doc.rect(M, y, W, rowH).fill(item.incluido ? "#EFF8F7" : C.pale);
        font(7, true, C.teal); text(labels[item.tipo] ?? "Producto", M + 10, y + 9, 219);
        font(9.2, true); text(title, M + 10, y + 23, 219);
        font(7.4, false, C.muted); text(note, M + 10, y + 25 + titleH, 219);
        font(9); text(item.cantidad, M + 237, y + 24, 33, { align: "center" });
        fit(dineroPdf(item.precioUnitario), M + 274, y + 24, 104, 8.8);
        fit(dineroPdf(item.subtotal), M + 388, y + 24, 95, 8.8, C.navy, true);
        y += rowH;
        doc.moveTo(M, y).lineTo(M + W, y).lineWidth(0.5).stroke(C.line);
      });
      y += 18;
      ensure(80);
      doc.roundedRect(M, y, W, 67, 7).fill(C.navy);
      font(9, true, "#D6F2F2"); text("TOTAL", M + 16, y + 16, 115);
      font(7.7, false, "#C3D1DD"); text("Pesos argentinos (ARS)", M + 16, y + 38, 145);
      fit(dineroPdf(model.total), M + 165, y + 19, W - 183, 23, "#FFFFFF", true);
      y += 84;
      if (model.presupuesto) {
        ensure(51);
        const p = model.presupuesto;
        font(8, false, C.muted); text("Tu presupuesto", M + 2, y, 150);
        fit(dineroPdf(p.limite), M + 170, y, W - 172, 10, C.navy, true);
        y += 20;
        font(8, false, C.muted); text(p.superado ? "Excedente sobre el presupuesto" : "Saldo del presupuesto", M + 2, y, 230);
        fit(dineroPdf(p.superado ? p.excedente : p.sobrante), M + 245, y, W - 247, 9, p.superado ? "#8A5510" : C.teal, true);
        y += 29;
      }
      for (const section of model.secciones) {
        if (!section.mensajes.length) continue;
        const firstH = height(section.mensajes[0], W - 18, 8.7);
        ensure(28 + firstH);
        font(10, true, C.navy); text(section.titulo, M, y, W); y += 24;
        for (const message of section.mensajes) {
          const h = height(message, W - 18, 8.7);
          ensure(h + 11);
          doc.circle(M + 3, y + 5, 1.7).fill(C.teal);
          font(8.7, false, C.muted); text(message, M + 14, y, W - 18);
          y += h + 10;
        }
        y += 10;
      }
      const range = doc.bufferedPageRange();
      for (let i = 0; i < range.count; i++) {
        doc.switchToPage(range.start + i);
        // El pie vive fuera del margen del cuerpo: impedir que PDFKit lo mande a otra página.
        const bottomMargin = doc.page.margins.bottom;
        doc.page.margins.bottom = 0;
        doc.moveTo(M, 785).lineTo(M + W, 785).lineWidth(0.6).stroke(C.line);
        font(7.3, false, C.muted);
        doc.text(model.pie, M, 796, { width: W - 67, lineBreak: false });
        doc.text(`${i + 1} / ${range.count}`, M + W - 52, 796, { width: 52, align: "right", lineBreak: false });
        font(6.8, false, C.muted);
        doc.text(model.referencia, M, 811, { width: W, lineBreak: false });
        doc.page.margins.bottom = bottomMargin;
      }
      doc.end();
    } catch (error) { doc.destroy(); reject(error); }
  });
}
