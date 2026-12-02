class ErrorApi extends Error {
  constructor(
    message,
    { status = 0, details = [], retryAfter = 0, protectedRequest = false } = {},
  ) {
    super(message);
    Object.assign(this, { status, details, retryAfter, protectedRequest });
  }
}

async function peticion(
  path,
  { method = "GET", body, token, signal } = {},
  accept = "application/json",
) {
  let response;
  try {
    const timeout = AbortSignal.timeout(12000);
    response = await fetch(`/api${path}`, {
      method,
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      headers: {
        Accept: accept,
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new ErrorApi(
      "No pudimos conectar con el catálogo. Comprobá tu conexión y volvé a intentar.",
    );
  }
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new ErrorApi(data.message ?? "No se pudo completar la operación.", {
      status: response.status,
      details: data.details,
      retryAfter: Number(response.headers.get("Retry-After") ?? 0),
      protectedRequest: Boolean(token),
    });
  }
  return response;
}
export async function solicitar(path, options) {
  const response = await peticion(path, options);
  try { return await response.json(); }
  catch { throw new ErrorApi("El servidor no respondió como esperábamos. Volvé a intentar."); }
}
export async function solicitarPdf(path, options) {
  const response = await peticion(path, options, "application/pdf");
  if (response.headers.get("Content-Type")?.split(";")[0] !== "application/pdf")
    throw new ErrorApi("No pudimos obtener el PDF. Volvé a intentar.");
  let blob;
  try { blob = await response.blob(); }
  catch (error) {
    if (options?.signal?.aborted) throw error;
    throw new ErrorApi("Se interrumpió la descarga del PDF. Volvé a intentar.");
  }
  const archivo = /filename="(GEB-[A-Za-z0-9-]+\.pdf)"/.exec(response.headers.get("Content-Disposition") ?? "")?.[1] ?? "GEB-Documento.pdf";
  return { blob, archivo };
}
