// La URL temporal apunta al blob, nunca contiene el JWT ni una dirección del servidor.
export function guardarPdf({ blob, archivo }) {
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = archivo;
  document.body.append(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
