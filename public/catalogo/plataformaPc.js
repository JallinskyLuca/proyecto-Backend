// El tipo de RAM se toma de las fichas, nunca del nombre comercial.
export function admitePlataforma(field, product, plataforma, opciones) {
  if (!["procesadorId", "motherboardId", "memoriaId"].includes(field))
    return true;
  if (!["DDR4", "DDR5"].includes(plataforma)) return false;
  const ficha = product.especificaciones;
  if (field !== "procesadorId") return ficha.tipoMemoria === plataforma;
  // Esto acota por socket disponible; el soporte exacto de CPU/BIOS se revisa aparte.
  return (
    opciones?.motherboards.some(
      (mb) =>
        mb.especificaciones.socket === ficha.socket &&
        mb.especificaciones.tipoMemoria === plataforma,
    ) ?? false
  );
}
