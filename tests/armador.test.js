import test from "node:test";
import bcrypt from "bcryptjs";
import { crearApiDePrueba } from "./helpers/apiFixture.js";
import { comprobarArmador } from "./helpers/armadorCases.js";
test("armador JSON: contrato, compatibilidad, cantidades y cotización exacta", async (t) => {
    const email = "armador@example.test",
        password = "PruebaArmador123!";
    const api = await crearApiDePrueba(t, {
        max: 100,
        usuarios: [
            {
                id: 1,
                email,
                password: bcrypt.hashSync(password, 10),
                rol: "admin",
            },
        ],
    });
    await comprobarArmador(t, api, { email, password });
});
