import test from "node:test";
import bcrypt from "bcryptjs";
import { crearApiDePrueba } from "./helpers/apiFixture.js";
import { comprobarGestion } from "./helpers/gestionCases.js";
test("gestión JSON: productos completos, categorías, inventario y sesiones", async (t) => {
    const email = "gestion@example.test",
        password = "GestionDePrueba123!";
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
    await comprobarGestion(t, api, { email, password });
});
