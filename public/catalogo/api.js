export class ErrorApi extends Error {
  constructor(
    message,
    { status = 0, details = [], retryAfter = 0, protectedRequest = false } = {},
  ) {
    super(message);
    Object.assign(this, { status, details, retryAfter, protectedRequest });
  }
}

export async function solicitar(
  path,
  { method = "GET", body, token, signal } = {},
) {
  let response;
  try {
    const timeout = AbortSignal.timeout(12000);
    response = await fetch(`/api${path}`, {
      method,
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      headers: {
        Accept: "application/json",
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
  let data;
  try {
    data = await response.json();
  } catch {
    throw new ErrorApi(
      "El servidor no respondió como esperábamos. Volvé a intentar.",
    );
  }
  if (!response.ok)
    throw new ErrorApi(data.message ?? "No se pudo completar la operación.", {
      status: response.status,
      details: data.details,
      retryAfter: Number(response.headers.get("Retry-After") ?? 0),
      protectedRequest: Boolean(token),
    });
  return data;
}
