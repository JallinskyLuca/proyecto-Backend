// Enteros BigInt: mismo redondeo positivo a centavos en JSON y PostgreSQL,
// sin sumar números de punto flotante ni aceptar importes enviados por el cliente.
export function aCentavos(value) {
    const text = String(value);
    const match = /^(\d+)(?:\.(\d+))?(?:e([+-]?\d+))?$/i.exec(text);
    if (!match || text.length > 1024)
        throw new Error("Precio almacenado inválido");
    const digits = BigInt(match[1] + (match[2] ?? ""));
    const power = Number(match[3] ?? 0) + 2 - (match[2]?.length ?? 0);
    if (!Number.isSafeInteger(power) || Math.abs(power) > 1024)
        throw new Error("Precio almacenado fuera de rango");
    if (power >= 0) return digits * 10n ** BigInt(power);
    const divisor = 10n ** BigInt(-power);
    return digits / divisor + ((digits % divisor) * 2n >= divisor ? 1n : 0n);
}
export function importe(cents) {
    return `${cents / 100n}.${String(cents % 100n).padStart(2, "0")}`;
}
