# Carrito y entorno de demostración

Implementado el **28/11/2026**: etapas 0 y 1 del [plan de evolución](plan-carrito-pagos-pdf-seguridad.md). Incluye carrito y controles iniciales de seguridad. Posteriormente se completaron [pedidos y reservas demo](pedidos-reservas.md); se incorporaron [pagos sandbox](pagos-mercadopago.md) y el [PDF profesional](pdf-profesional.md), con su alcance documentado.

## Cómo abrirlo

Con las dependencias instaladas y PostgreSQL configurado en el `.env` privado:

```powershell
npm run db:backup
npm run db:migrate
npm run demo:prepare
npm run demo:start
```

`db:migrate` agrega la migración `009_carrito.sql` al entorno principal. Hacerlo antes de reiniciar ese servidor. Las migraciones anteriores se conservan.

`demo:prepare` usa las credenciales administrativas locales del `.env` para crear **otra base**, `tienda_backend_demo`, y el rol limitado `geb_demo_app`. Genera `.env.demo` con contraseña SQL y clave JWT nuevas; ese archivo está ignorado por Git y no debe compartirse. No sobrescribe una configuración inesperada ni adopta una base existente sin su marca de demostración.

La primera preparación carga **41 productos ficticios, 19 fichas y 10 unidades por producto**, con movimientos identificados como ficticios. No copia cuentas, sesiones ni inventario del proyecto principal. Al repetir el comando, actualiza migraciones y permisos sin reponer stock ni borrar cuentas existentes. La cuenta de aplicación no puede crear tablas ni modificar el historial de stock; las migraciones se ejecutan con la conexión administrativa.

| Entorno                          | Catálogo                                                                    | Swagger                                                     |
| -------------------------------- | --------------------------------------------------------------------------- | ----------------------------------------------------------- |
| Principal, puerto predeterminado | [localhost:3000/catalogo/](http://localhost:3000/catalogo/)                 | [localhost:3000/api/docs/](http://localhost:3000/api/docs/) |
| Demo aislada                     | [localhost:3012/catalogo/#carrito](http://localhost:3012/catalogo/#carrito) | [localhost:3012/api/docs/](http://localhost:3012/api/docs/) |

Los puertos del principal pueden variar según `.env`; la demo generada usa 3012. Registrarse desde Crear cuenta para probar persistencia: no hay una contraseña predeterminada. El servidor escucha en `127.0.0.1`; no se abrió un túnel público.

## Recorrido de uso

1. Agregar productos desde el catálogo o su detalle y abrir el icono del carrito.
2. Cambiar cantidades, quitar líneas o vaciar. Recargar para comprobar que la selección sigue disponible.
3. Iniciar sesión: el servidor conserva el carrito de esa cuenta. Cuando un producto aparece en ambos carritos, se conserva la **mayor cantidad**, evitando duplicarla por reintentos. El borrador visitante se limpia solo después de la confirmación del servidor.
4. Cerrar sesión: el carrito privado deja de mostrarse y no se copia al almacenamiento del visitante.
5. En el armador, revisar la cotización y usar Agregar al carrito. Una combinación incompatible se rechaza; una selección incompleta pide confirmar que se agregan piezas. El cooler incluido no genera otro artículo cobrable.

El máximo es de **30 productos distintos y 10 unidades por producto**. Un producto sin stock puede permanecer con su advertencia. Agregar al carrito no reserva, descuenta ni modifica stock. En la demo ahora se puede revisar y confirmar una reserva desde el carrito; en el entorno principal esa acción permanece deshabilitada.

El visitante guarda únicamente identificadores y cantidades en `localStorage`; el backend vuelve a consultar productos y calcula precios y totales en centavos enteros. El carrito autenticado se guarda en PostgreSQL y requiere sesión vigente. El modo JSON conserva la cotización pública y la selección visitante; las rutas del carrito privado responden 503.

Los productos desactivados o inexistentes se muestran como no disponibles, sin exponer metadatos del archivo histórico. Sus importes quedan fuera del total y `totalParcial=true` lo advierte. Los precios son orientativos y pueden cambiar al actualizar la selección.

## API y Postman

Este bloque incorporó ocho operaciones y llevó la API a 33. Con pedidos llegó a 37 y con las rutas de pagos de prueba llegó a 40; con PDF tiene **42 operaciones documentadas** (combinaciones de método y ruta, sin contar archivos estáticos).

| Método y ruta                           | Acceso  | Cuerpo                                                            |
| --------------------------------------- | ------- | ----------------------------------------------------------------- |
| `GET /api/entorno`                      | Público | Sin cuerpo: modo, límites y compras deshabilitadas                |
| `POST /api/carrito/cotizar`             | Público | `{ "items": [{ "productoId": 1, "cantidad": 2 }] }`               |
| `GET /api/carrito`                      | Cuenta  | Sin cuerpo: carrito propio y versión                              |
| `POST /api/carrito/items`               | Cuenta  | `{ "productoId": 1, "cantidad": 1, "version": 0 }`                |
| `PATCH /api/carrito/items/:productoId`  | Cuenta  | `{ "cantidad": 2, "version": 1 }`                                 |
| `DELETE /api/carrito/items/:productoId` | Cuenta  | `{ "version": 2 }`                                                |
| `DELETE /api/carrito`                   | Cuenta  | `{ "version": 3 }`                                                |
| `POST /api/carrito/importar`            | Cuenta  | `{ "items": [{ "productoId": 1, "cantidad": 2 }], "version": 4 }` |

Los IDs y las versiones de esos cuerpos son ejemplos. Consultar primero los productos reales y `GET /api/carrito`. En Postman ajustar `base_url` a `http://localhost:3012`, hacer login, completar `token` y copiar la versión devuelta a `carrito_version` después de cada escritura. No hay scripts automáticos de tests en la colección.

Una edición con versión antigua devuelve **409** y no aplica el cambio. Consultar otra vez el carrito y decidir la operación con la versión nueva. El navegador lo actualiza y solicita reintentar; no repite silenciosamente una suma. Campos como precio, total o usuarioId se rechazan. Cada ruta privada toma el propietario del token, nunca del cuerpo o de la URL.

## Cómo se conecta el código

| Archivo                                                                        | Responsabilidad                                                               |
| ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------- |
| `src/config/entorno.js`                                                        | Validar modo local/demo, base demo fija y configuración pública sin secretos  |
| `scripts/preparar-demo.js`                                                     | Crear el entorno separado, aplicar migraciones, semillas iniciales y permisos |
| `database/migrations/009_carrito.sql`                                          | Carrito único por cuenta, versión y líneas con claves foráneas y límites      |
| `src/routes/routesCarrito.js`                                                  | Rutas, autenticación, límite de peticiones y registro de eventos              |
| `src/controllers/carritoController.js`                                         | Adaptar HTTP a las operaciones del servicio                                   |
| `src/validators/carrito.js`                                                    | Campos permitidos, IDs, cantidades, consolidación y versión                   |
| `src/services/carritoService.js`                                               | Sumar/importar líneas, consultar precios, disponibilidad y totales exactos    |
| `src/repositories/carritoRepository.js`                                        | Leer por propietario y escribir con transacción y bloqueo del carrito         |
| `public/catalogo/carrito.js`                                                   | Selección visitante, sincronización de cuenta, errores y vista del carrito    |
| `public/catalogo/carrito.css`                                                  | Tarjetas, cantidades y resumen adaptados a celular                            |
| `public/catalogo/app.js`, `ui.js`, `armador.js`                                | Conectar catálogo, detalle, sesión y cotización del armador con el carrito    |
| `public/api-docs/openapi.json`, `postman/geb-hardware.postman_collection.json` | Contrato y solicitudes manuales                                               |

La ruta pasa por controlador, validador y servicio. El repositorio bloquea la fila del carrito, verifica su versión y modifica todas sus líneas en una transacción. Así, dos pestañas no sobrescriben cambios ni superan el límite de productos. La validación de productos durante esa escritura usa la misma conexión SQL. El precio se consulta de nuevo para la respuesta y no queda congelado: eso corresponderá al pedido.

## Seguridad aplicada y evidencia

| Control                | Implementación                                                                                              | Verificación realizada                                                                                 |
| ---------------------- | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Propiedad y sesión     | Middleware existente y consultas por usuario autenticado                                                    | Dos cuentas aisladas, sin acceso por usuarioId suministrado                                            |
| Integridad de importes | Campos permitidos y cálculo con `BigInt`                                                                    | Precio falsificado rechazado y total exacto                                                            |
| Concurrencia           | Bloqueo de fila, transacción y versión                                                                      | Dos escrituras con la misma versión: una aceptada y otra 409                                           |
| Recursos               | 30 productos, 10 unidades, cuerpo de 100 KB y 120 operaciones de carrito/minuto/IP                          | Cantidades y límite de líneas rechazados sin cambios parciales                                         |
| Registro               | `registroLimiter.js`: 10 intentos/hora/IP                                                                   | Intento 11 devuelve 429 con `Retry-After`                                                              |
| Cabeceras y caché      | Sin `X-Powered-By`; `nosniff`, `Referrer-Policy`, `X-Frame-Options`; auth/carrito `no-store`; CSP existente | Cabeceras comprobadas y respuestas privadas sin caché                                                  |
| Trazabilidad           | ID de solicitud; eventos de carrito y errores internos                                                      | Sin cuerpos, contraseñas ni JWT en los eventos nuevos                                                  |
| Aislamiento demo       | Base fija, rol limitado y compras deshabilitadas                                                            | Modo inválido y demo apuntando al principal rechazados; rol demo sin lectura de usuarios del principal |
| Interfaz móvil         | Una columna y controles táctiles                                                                            | Navegador integrado a 320, 375, 768 y 1280 px sin desborde horizontal                                  |

También se comprobó conservación tras recarga, importación repetida sin duplicar unidades, cierre de sesión, recuperación de conexión, piezas del armador y cooler incluido. El stock y los movimientos permanecieron iguales durante las pruebas del carrito; los datos principales se compararon con una referencia previa. Las cuentas y el producto temporales de verificación se retiraron.

Estas comprobaciones fueron temporales; no se agregó una suite permanente ni dependencias de ejecución. Son evidencia de este bloque, no una certificación OWASP. El JWT sigue en almacenamiento de sesión accesible a JavaScript; CSP y escape reducen riesgo, pero no lo convierten en inmune a XSS. Los límites se mantienen en memoria de un proceso y deben revisarse antes de exponer una instalación pública.

## Siguiente bloque

Los [pedidos con copia de precios, reservas y vencimiento](pedidos-reservas.md) están implementados en la demo. La [integración de Mercado Pago de prueba](pagos-mercadopago.md) tiene una compra sandbox acreditada, con escenarios externos pendientes documentados. El [PDF profesional](pdf-profesional.md) ya permite descargar cotizaciones y comprobantes confirmados; no se efectuaron cobros reales.
