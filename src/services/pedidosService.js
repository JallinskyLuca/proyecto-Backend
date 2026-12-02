import * as repo from "../repositories/pedidosRepository.js";
import { entorno, reservaMinutos } from "../config/entorno.js";
import { storageDriver } from "../config/database.js";
import {
  crearPedidoEntrada,
  cancelarPedidoEntrada,
} from "../validators/pedidos.js";
import { validarId } from "../validators/validaciones.js";
import { validarPaginaMovimientos } from "../validators/consultaCatalogo.js";
import { paginar } from "../utils/productos.js";
import ApiError from "../utils/ApiError.js";

export function exigirDemo() {
  if (entorno.modo !== "demo" || storageDriver !== "postgres")
    throw new ApiError(
      503,
      "Los pedidos de prueba están disponibles únicamente en la demo aislada",
    );
}
const encontrado = (p) => {
  if (!p) throw new ApiError(404, "Pedido no encontrado");
  return p;
};
export async function crear(usuarioId, body) {
  exigirDemo();
  const entrada = crearPedidoEntrada(body);
  try {
    return await repo.crearPedido(usuarioId, entrada, reservaMinutos);
  } catch (e) {
    if (["55P03", "57014", "40P01"].includes(e.code))
      throw new ApiError(
        409,
        "La selección se está actualizando. Reintentá la misma confirmación",
      );
    throw e;
  }
}
export async function listar(usuarioId, query) {
  exigirDemo();
  const f = validarPaginaMovimientos(query);
  const r = await repo.listarPedidos(usuarioId, f);
  return paginar(r.data, r.total, f.pagina, f.limite);
}
export async function obtener(usuarioId, id) {
  exigirDemo();
  return encontrado(await repo.obtenerPedido(usuarioId, validarId(id)));
}
export async function cancelar(usuarioId, id, body) {
  exigirDemo();
  cancelarPedidoEntrada(body);
  return encontrado(await repo.cancelarPedido(usuarioId, validarId(id)));
}
export function iniciarVencimientos() {
  if (entorno.modo !== "demo" || storageDriver !== "postgres") return () => {};
  let running = null;
  const run = () =>
    running ??
    (running = repo
      .vencerPedidos()
      .then((n) => {
        if (n)
          console.info(
            JSON.stringify({ evento: "pedidos_vencidos", cantidad: n }),
          );
      })
      .catch((e) =>
        console.error(
          "No se pudieron actualizar vencimientos:",
          e.code ?? e.name,
        ),
      )
      .finally(() => {
        running = null;
      }));
  const timer = setInterval(run, 30000);
  timer.unref();
  run();
  return async () => {
    clearInterval(timer);
    await running;
  };
}
