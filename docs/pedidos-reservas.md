# Pedidos demo y reservas de stock

Etapa 20 del proyecto, implementada el **28/11/2026**. Completa la etapa 2 del [plan](plan-carrito-pagos-pdf-seguridad.md): pedidos privados con precios conservados, reservas temporales, cancelación y vencimiento. La [entrega posterior de Mercado Pago](pagos-mercadopago.md) agrega el código de pagos de prueba, con activación y validación externa aún pendientes. No hay cobros reales, envíos ni comprobantes de compra.

## Probar desde la web

Con PostgreSQL configurado y las dependencias instaladas:

```powershell
npm run db:backup
npm run db:migrate
npm run demo:prepare
npm run demo:start
```

Si la demo ya está ejecutándose, detenerla antes de `demo:start`. `demo:prepare` actualiza el esquema y los permisos sin reiniciar el stock ni copiar cuentas. El servidor principal también necesita la migración `010_pedidos_reservas.sql`, porque consulta disponibilidad descontando reservas; crear pedidos está habilitado **solo en la demo**. Los archivos privados `.env` y `.env.demo` se conservan fuera de Git.

1. Abrir el [catálogo demo](http://localhost:3012/catalogo/), crear una cuenta propia o ingresar y agregar productos al carrito.
2. Elegir **Revisar pedido demo**. Se vuelven a consultar precios y disponibilidad. Leer los productos, cantidades, total y duración de la reserva.
3. Elegir **Confirmar reserva demo**. El servidor guarda el pedido, reserva todas sus líneas y vacía el carrito en una transacción.
4. Consultar **Mis pedidos**: estado, fecha, vencimiento, total y detalle conservado. Recargar mantiene el pedido.
5. Usar **Cancelar reserva** para liberar sus unidades. Si vence, también quedan disponibles sin que el navegador tenga que permanecer abierto. Cancelar no devuelve automáticamente artículos al carrito.

La reserva dura **15 minutos** de forma predeterminada. `RESERVA_MINUTOS` admite de 1 a 60 en `.env.demo`; reiniciar el servidor después de cambiarla. Solo afecta pedidos nuevos. El límite es de tres pedidos pendientes no vencidos por cuenta, además de los límites del carrito de 30 productos y 10 unidades por producto.

No hay una cuenta ni contraseña predeterminadas. Las cuentas de verificación se eliminan al cerrar el trabajo. El modo JSON y el entorno principal mantienen catálogo, armador y carrito según sus capacidades anteriores; las rutas de pedidos autenticadas responden 503 fuera de la demo PostgreSQL.

## Qué significa el stock

| Dato                                     | Significado                                                    |
| ---------------------------------------- | -------------------------------------------------------------- |
| `stock` del producto                     | Unidades físicas registradas en inventario                     |
| `stockReservado` del producto            | Unidades de reservas activas cuyo vencimiento todavía no llegó |
| `stockDisponible` del producto           | Stock físico menos reservas activas no vencidas                |
| `stock` de una línea del carrito/armador | Unidades disponibles para esa selección, descontando reservas  |

El catálogo y el detalle muestran disponibilidad; la tabla administrativa conserva la columna de stock físico. La API de producto expone los tres datos en PostgreSQL. El adaptador JSON no tiene reservas; su disponibilidad sigue siendo `stock`.

**Reservar y liberar no crea movimientos de inventario.** Con una unidad física y una reservada, el físico sigue en 1 y el disponible queda en 0. Al cancelar o vencer vuelve a haber 1 disponible; no se registra una entrada ficticia. Las salidas manuales de administración se rechazan si consumirían unidades reservadas. La [integración posterior de pagos](pagos-mercadopago.md) incorpora el descuento físico y su movimiento cuando se verifica una aprobación con reserva vigente; permanece deshabilitada hasta configurar el sandbox.

## Estados y consistencia

```mermaid
stateDiagram-v2
    [*] --> pendiente: Confirmar selección válida
    pendiente --> cancelado: Cancelar antes de vencer
    pendiente --> vencido: Alcanzar venceEn
```

`pendiente` se presenta como **Reservado** en la web y no significa pagado. El diagrama resume el bloque original de reservas; la entrega posterior agrega `confirmado` y `en_revision` para pagos de prueba. Las líneas guardan producto, SKU, nombre, cantidad, precio unitario y subtotal aceptados: cambiar o desactivar un producto posteriormente no modifica ese pedido.

Al confirmar, el repositorio bloquea el carrito y los productos en orden de ID. Después del bloqueo consulta nuevamente las reservas en otra sentencia, para observar las operaciones que terminaron mientras esperaba. Verifica versión, revisión de precios, producto activo y disponibilidad de todas las líneas. Cualquier conflicto revierte toda la operación y conserva el carrito.

El servidor emite `revision` en la cotización: un HMAC sobre IDs, cantidades, moneda y precios actuales. El pedido recibe esa revisión y la compara con los productos bloqueados. Un cambio de precio devuelve 409 y exige volver a revisar. La revisión no sustituye autenticación ni propiedad y no contiene una autorización de pago.

Cada confirmación lleva una `claveIdempotencia` UUID v4 nueva. Reintentar **la misma clave y contenido** devuelve el pedido original, incluso si ya venció o se canceló; no crea otra reserva ni vuelve a vaciar el carrito. Reutilizarla con otra versión/revisión devuelve 409. Un bloqueo asesor por usuario/clave y una restricción `UNIQUE` serializan reintentos simultáneos. La interfaz conserva la clave cuando la respuesta se pierde y permite reintentar.

Los vencimientos dependen del reloj SQL. Las consultas descuentan solo reservas todavía vigentes, y las respuestas presentan el estado efectivo vencido al llegar su fecha. Un proceso al arrancar y cada 30 segundos persiste vencimientos en lotes de hasta 100, con `SKIP LOCKED`, sin solaparse consigo mismo. Reiniciar recupera el trabajo pendiente; la disponibilidad se libera por fecha incluso si ese proceso está detenido. La web actualiza los pedidos visibles al alcanzar su vencimiento y al volver a la pestaña.

El diseño sigue las garantías de [Read Committed](https://www.postgresql.org/docs/19/transaction-iso.html#XACT-READ-COMMITTED) y las recomendaciones de [bloqueo y orden consistente de filas](https://www.postgresql.org/docs/19/explicit-locking.html#LOCKING-DEADLOCKS) de PostgreSQL. No hay llamadas a proveedores externos dentro de una transacción.

## API: cuatro operaciones nuevas

Este bloque llevó la aplicación a 37 operaciones; con pagos llegó a 40 y con PDF tiene **42 operaciones documentadas**. Las cuatro de esta guía requieren Bearer vigente y toman el usuario desde la sesión. Un pedido ajeno responde 404, también para un administrador: el módulo no agrega una ruta de gestión de pedidos de terceros.

| Método y ruta                        | Función                                                          |
| ------------------------------------ | ---------------------------------------------------------------- |
| `POST /api/pedidos`                  | Crear pedido y reservas; 201 nuevo, 200 si es el mismo reintento |
| `GET /api/pedidos?pagina=1&limite=5` | Pedidos propios por ID descendente; máximo 100 por página        |
| `GET /api/pedidos/:id`               | Consultar un pedido propio y sus líneas conservadas              |
| `POST /api/pedidos/:id/cancelar`     | Cancelar/liberar; repetir conserva su estado terminal            |

El cuerpo de creación contiene solamente:

```json
{
  "version": 2,
  "revision": "copiar los 64 caracteres de GET /api/carrito",
  "claveIdempotencia": "c7173af1-39cf-415c-8919-18201f0df066"
}
```

El JSON ilustra los campos; reemplazar versión y revisión por los valores actuales y generar una clave para cada nueva confirmación. No enviar usuario, precio, total, moneda ni estado. Cancelar admite `{}` o ausencia de cuerpo, y rechaza campos adicionales. Solo el listado admite los parámetros `pagina` y `limite`.

En [Swagger demo](http://localhost:3012/api/docs/) usar login → Authorize → consultar carrito → confirmar pedido → copiar ID → consultar/cancelar. En Postman ajustar `base_url`, `token`, `carrito_version`, `carrito_revision`, `pedido_clave` y `pedido_id`. Para generar manualmente una nueva clave:

```powershell
node --input-type=module -e "import { randomUUID } from 'node:crypto'; console.log(randomUUID())"
```

Conservar la clave, versión y revisión si hubo un error de conexión y no se sabe si la primera confirmación llegó. También se puede consultar Mis pedidos antes de reintentar. No usar un generador que cambie automáticamente la clave en cada envío.

Respuestas relevantes: 400 datos inválidos/carrito vacío; 401 sesión ausente o revocada; 404 pedido inexistente/ajeno; 409 versión/precios/disponibilidad/clave en conflicto o tres pendientes; 429 límite de peticiones; 503 fuera del entorno permitido. Un conflicto no confirma parcialmente artículos.

## Archivos y relaciones

| Archivo                                                       | Función                                                                     |
| ------------------------------------------------------------- | --------------------------------------------------------------------------- |
| `database/migrations/010_pedidos_reservas.sql`                | Tablas `pedidos`, `pedido_items`, `reservas_stock`, índices y restricciones |
| `src/config/entorno.js`                                       | Habilitar pedidos solo en demo y validar duración de reserva                |
| `src/validators/pedidos.js`                                   | Campos permitidos, versión, revisión y UUID                                 |
| `src/routes/routesPedidos.js`                                 | Autenticación, límites, caché y eventos de auditoría                        |
| `src/controllers/pedidosController.js`                        | HTTP, 201/200, listado y detalle                                            |
| `src/services/pedidosService.js`                              | Entorno permitido, validación, errores y proceso de vencimientos            |
| `src/repositories/pedidosRepository.js`                       | Propiedad, transacciones, bloqueos, reintentos, copia de precios y estados  |
| `src/repositories/postgres/disponibilidadSql.js`              | Expresión compartida de reservas vigentes y disponibilidad                  |
| `src/utils/revisionCarrito.js`                                | Revisión del contenido y precios vistos                                     |
| `src/repositories/postgres/productosRepository.js`            | Impedir salidas manuales sobre unidades reservadas                          |
| `src/services/carritoService.js`, `configuracionesService.js` | Cotizar según disponibilidad y emitir revisión del carrito                  |
| `src/server.js`                                               | Iniciar/detener el proceso de vencimientos con el servidor                  |
| `scripts/preparar-demo.js`                                    | Migrar y conceder permisos mínimos al rol de aplicación                     |
| `public/catalogo/pedidos.js`, `pedidos.css`                   | Revisión, confirmación, listado, detalle, cancelación y vista móvil         |
| `public/catalogo/app.js`, `carrito.js`, `index.html`          | Navegación y conexión del carrito con pedidos                               |

Flujo: interfaz → ruta autenticada → controlador → servicio/validador → repositorio → PostgreSQL. La línea de reserva referencia la misma combinación pedido/producto que la línea del pedido. No existe un checkout simulado que declare pagos aprobados sin consultar un proveedor.

## Controles y comprobaciones

- SQL parametrizado, propietario tomado de la sesión, errores sin trazas y respuestas de pedidos `no-store`.
- Límite de 60 peticiones/minuto/IP en pedidos y 10 confirmaciones/minuto/cuenta; tres pendientes por cuenta. Los límites de frecuencia se mantienen en memoria de un proceso.
- Tiempo máximo de espera de bloqueos de 5 segundos y de sentencias de creación de 10 segundos. Un conflicto transitorio pide reintentar la misma confirmación.
- El rol demo puede insertar/leer líneas del pedido, pero no actualizarlas ni borrarlas. Solo puede actualizar estado/fecha del pedido y estado de la reserva; no modificar importes conservados mediante ese rol.
- Eventos de operación con ID de solicitud, actor, pedido y estado; sin JWT, contraseñas ni cuerpos completos.
- Verificación temporal de última unidad concurrente, repetición concurrente, clave reutilizada con contenido distinto, propiedad entre cuentas, precios cambiados, copia histórica, cancelación repetida, vencimiento y recuperación, tres pendientes, paginación y stock físico sin cambios.
- Navegador integrado: confirmar, recargar, cancelar y cerrar sesión; sin errores de consola. Vista de pedidos sin desborde horizontal a 320, 375, 768 y 1280 px.
- Comparación de productos, usuarios y movimientos del principal antes/después; conservados. Cuentas y productos temporales retirados; no se agregó una suite permanente ni dependencias de ejecución.

Son controles del bloque implementado, no una certificación OWASP ni una instalación lista para vender por Internet. El [PDF profesional](pdf-profesional.md) está implementado; el comprobante se descarga solo para pedidos propios confirmados con pago aprobado y verificado. El [código de Mercado Pago de prueba](pagos-mercadopago.md) está preparado, con prueba local y activación externa documentadas por separado.
