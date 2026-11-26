// Node carga .env al ejecutar npm start o npm run dev.
// La configuración se valida una sola vez, antes de abrir el servidor.
const jwtSecret = process.env.JWT_SECRET;

if (
    !jwtSecret ||
    jwtSecret !== jwtSecret.trim() ||
    Buffer.byteLength(jwtSecret, "utf8") < 32
) {
    throw new Error(
        "JWT_SECRET es obligatoria: usá una clave aleatoria de al menos 32 bytes, sin espacios al principio ni al final.",
    );
}

const portValue = process.env.PORT ?? "3000";
const port = Number(portValue);

if (
    !/^\d+$/.test(portValue) ||
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65535
) {
    throw new Error("PORT debe ser un número entero entre 1 y 65535.");
}

function enteroPositivo(nombre, valorPredeterminado, maximo) {
    const value = process.env[nombre] ?? String(valorPredeterminado);
    const number = Number(value);
    if (
        !/^\d+$/.test(value) ||
        !Number.isSafeInteger(number) ||
        number < 1 ||
        number > maximo
    ) {
        throw new Error(`${nombre} debe ser un entero entre 1 y ${maximo}.`);
    }
    return number;
}

export const config = Object.freeze({
    port,
    jwtSecret,
    loginMaxAttempts: enteroPositivo("LOGIN_MAX_ATTEMPTS", 5, 10000),
    loginWindowMs: enteroPositivo("LOGIN_WINDOW_MS", 900000, 2147483647),
});
