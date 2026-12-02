# Revisión de seguridad OWASP

Revisado el **02/12/2026** sobre el monolito local y su demo PostgreSQL. Es una revisión acotada con correcciones y evidencia; **no certifica un nivel completo de ASVS ni habilita ventas reales**. Se mantiene el alcance del curso: Postman manual, sin suite permanente ni servicios pagos.

Referencias consultadas: [ASVS 5.0.0](https://owasp.org/www-project-application-security-verification-standard/), [OWASP API Security 2023](https://owasp.org/API-Security/editions/2023/en/0x11-t10/), [seguridad REST](https://cheatsheetseries.owasp.org/cheatsheets/REST_Security_Cheat_Sheet.html) y [protección de solicitudes entre sitios](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html). La matriz usa áreas de estos documentos, sin afirmar conformidad con todos sus requisitos.

## Cambios de esta entrega

1. **Host local controlado.** El backend acepta `localhost`, `127.0.0.1` o `[::1]` con el puerto real del servidor. Continúa escuchando solo en `127.0.0.1`; permitir el nombre IPv6 no crea un listener IPv6. Un dominio arbitrario que resuelva hacia loopback no obtiene acceso mediante su propio Host. El gateway admite además el hostname HTTPS exacto configurado en `MP_PUBLIC_ORIGIN`.
2. **Origen del navegador.** La API rechaza un Origin diferente del origen de destino, incluido `null`. Rechaza escrituras con Fetch Metadata `cross-site` o `same-site`. El frontend y Swagger comparten origen. Postman/CLI sin estas cabeceras y Webhooks servidor a servidor siguen admitidos, sujetos a sus permisos Bearer/HMAC. Estas cabeceras son una defensa del navegador; no sustituyen autenticación y un cliente HTTP puede falsificarlas.
3. **Contrato JSON explícito.** Los cuerpos usan `Content-Type: application/json`. Se retiró el parser de formularios URL encoded y se deshabilitó la descompresión de solicitudes. Se devuelve 415 ante formato/codificación no admitidos y 413 ante exceso de tamaño. API: 100 KiB; gateway: 20 KiB. No se exige un cuerpo para las operaciones que no lo necesitan.
4. **Recursos acotados.** Cuota general `/api`: 300 solicitudes/minuto/IP antes del procesamiento JSON. Se conservan los límites más estrictos de autenticación, carrito, pedidos, pagos y PDF. El gateway aplica 120/minuto/IP a todo el tráfico público, incluidos retorno y rutas inexistentes; se verificó por separado en un proceso temporal. Ambos servidores tienen 10 s para cabeceras, 15 s para recibir la solicitud, 5 s de keep-alive y 100 solicitudes por socket. Estos tiempos no equivalen a un timeout global de ejecución SQL.
5. **Cabeceras y caché.** Todas las respuestas API llevan `Cache-Control: no-store`, incluso las de error. Se unificaron Request ID, nosniff, DENY, CSP base y Permissions Policy para cámara, micrófono, ubicación y Payment Request API. Catálogo, Swagger y retorno conservan las CSP específicas que necesitan. No se impone HSTS a HTTP local.
6. **Registro seguro.** Fallos HTTP y operaciones de autenticación emiten `seguridad_http`, con solicitud, método, patrón de ruta, código y usuario interno cuando existe. No registran URL, query, cuerpos, Bearer, contraseñas ni tarjetas. Los motivos de bloqueo son constantes. Continúan los eventos específicos de carrito, pedido y webhook.
7. **Autenticación.** Un login con email inexistente también ejecuta bcrypt, para reducir la diferencia de costo respecto de una contraseña incorrecta. No se presenta como eliminación completa de la enumeración: el registro todavía informa email duplicado con 409.

Archivos principales: `src/middlewares/seguridadHttp.js`, `src/config/servidorHttp.js`, `src/app.js`, `src/gateway.js`, `src/server.js`, `src/services/authService.js` y `src/middlewares/errorHandler.js`. Swagger 1.7.0 y Postman conservan **42 operaciones**.

## Matriz de controles y evidencia

| Área OWASP | Control actual | Evidencia y estado |
| --- | --- | --- |
| API1: propiedad de objetos | Cuenta obtenida de sesión; consultas con propietario para carrito, PCs, pedidos, checkout, conciliación y PDF | Otra cuenta no ve el carrito ni accede al pedido/PC/PDF; pedido ajeno, cancelación, checkout y conciliación devuelven 404. Verificado por HTTP |
| API2: autenticación | HS256 explícito, expiración, jti y sesión revocable; bcrypt y cuotas | Token alterado, expirado o HS384 rechazados; logout y cambio de contraseña invalidan sesiones. Verificado |
| API3/API5: propiedades y funciones | Registro crea usuario; lista de campos; rol consultado en servidor | Enviar rol/precio/propietario extra falla. Claim admin en JWT no da acceso; promover/revocar rol en BD afecta el token ya emitido. Verificado |
| API4/API6: consumo y abuso | Tamaños, cantidades, páginas, cuotas, timeouts HTTP/SDK, checkout único | 400/413/415/429; body comprimido rechazado; cuota global agotada sin consultas DB masivas. Límites PDF verificados en su entrega |
| Inyección y XSS | SQL parametrizado, orden mediante lista permitida, escape de texto y CSP | Búsqueda con SQL literal no amplía resultados; ID/orden SQL inválidos devuelven 400. Revisión de templates de catálogo, carrito y pedidos. No se declara un pentest XSS exhaustivo |
| API7/API10: integración externa | SDK con destino fijo; URLs de checkout permitidas; vendedor test, moneda, importe, líneas, vigencia y acreditación comprobados | URLs con host parecido, credenciales, HTTP o puerto extra rechazadas. Vendedor/importe/pago parcial o múltiple llevan a revisión sin salida. SDK controlado |
| Integridad de negocio | Reserva, revisión HMAC de precios, clave idempotente, bloqueo y movimiento único | Versión antigua da 409; repetir pedido devuelve el original; aprobaciones concurrentes generan una sola salida; estado antiguo no retrocede confirmado; aprobación tardía queda en revisión. Verificado con fixtures |
| Firma y recuperación | HMAC normalizado, timestamp, cuerpo consistente, cola durable y recuperación de checkout | Firma falsa/antigua falla; live_mode real falla; recepción repetida guarda un evento. Timeout de creación se recupera buscando, sin otro POST. SDK controlado y HTTP |
| API8: configuración | Loopback, Host/Origin, cabeceras, gateway mínimo, secretos privados | Host/Origin ajenos dan 403. Gateway HTTPS: retorno 200, catálogo y archivo privado 404. Verificado contra el túnel real |
| Permisos SQL | Rol demo sin superusuario, creación de bases/roles ni replicación | Con ese rol no se pueden leer productos de la base principal. Verificado sin escrituras sobre la base principal |
| Dependencias y secretos | Lockfile; SDK/PDFKit fijados; .env ignorados y respuestas sin trazas | `npm audit --omit=dev`: 0 avisos; 155 archivos de texto de código/documentación comparados con secretos privados actuales: 0 coincidencias. No constituye escaneo de todo el historial Git o de todas las copias locales |
| Registro y errores | Request ID y campos de log limitados, errores públicos sin trazas | Se capturaron eventos de revisión y se comprobó que no contienen las contraseñas, JWT o claves MP usadas. Verificado |
| API9: inventario | Swagger/Postman con seguridad, errores y demo explícitos | 42 operaciones y referencias locales OpenAPI coherentes. Sin endpoints administrativos de reejecución de pagos |

## Alcance de las pruebas

Se ejecutaron **67 comprobaciones HTTP** y escenarios adicionales de servicio con el SDK de Mercado Pago interceptado localmente. Estos últimos no enviaron órdenes ni pagos al proveedor. Incluyeron pendiente/rechazado, pérdida de respuesta, proveedor caído, aprobación duplicada, actualización antigua, importe/vendedor incorrectos, pago parcial/múltiple y aprobación tardía.

Se usaron dos cuentas y un producto descartables en `tienda_backend_demo`. Las reservas, pedidos, eventos, sesiones y movimientos asociados se retiraron al terminar. Un hash del contenido ordenado de 15 tablas confirmó que los registros previos quedaron iguales; las secuencias de IDs pueden avanzar al insertar y borrar datos de revisión. No se modificó el inventario del proyecto principal ni se repitió el movimiento del pedido sandbox original.

En el navegador integrado se comprobaron búsqueda del catálogo, cotización del armador y Execute de Swagger con respuesta 200, sin errores de consola observados en el catálogo.

También se volvió a consultar el proveedor real: vendedor test argentino y orden anterior `processed/accredited` por $4.500. Esto es una consulta de lectura y no equivale a ejecutar los escenarios externos pendientes. [Evidencia diferenciada de Mercado Pago](pagos-mercadopago.md).

## Recorrido manual en Postman

Usar la demo con dos cuentas propias de prueba, manteniendo credenciales solo dentro del entorno privado de Postman:

1. Registrar e iniciar sesión. `GET /api/auth/me` debe devolver datos públicos de la cuenta, sin hash ni sesiones. Cerrar sesión y repetir con el mismo token: 401.
2. Como usuario común, intentar crear un producto o consultar movimientos: 403. Enviar `rol: admin` al registro: 400.
3. Crear una PC/pedido con A. Con el token de B consultar o cancelar ese pedido y descargar su PDF: 404; consultar/eliminar la PC de A: 404.
4. Agregar al carrito y repetir con versión anterior: 409. No enviar precios ni usuarioId. Repetir la misma confirmación de pedido con su clave/revisión: mismo ID, sin otra reserva.
5. En una solicitud con cuerpo elegir **raw → JSON**. Cambiarlo a Text o URL encoded: 415. Añadir `Origin: https://otro.example` o `Sec-Fetch-Site: cross-site` a una escritura: 403. Quitar esas cabeceras al volver al recorrido normal.
6. Revisar `Cache-Control: no-store`, `X-Request-Id` y los límites/Retry-After. No agotar reiteradamente las cuotas del usuario durante una presentación.
7. Para pagos usar exclusivamente la demo y los datos oficiales sandbox. Cambiar `status=approved` en el retorno no confirma un pedido. El resultado debe verse en Mis pedidos después de la consulta verificada.

No pegar claves reales en cuerpos, URLs o ejemplos; las solicitudes de seguridad no requieren quitar autenticación ni desactivar los controles.

## Pendientes y límites para una publicación futura

- **Verificación externa MP:** el evento original aprobado sigue con un 401 histórico. El pedido 45 ya mostró un pago real de sandbox en procesamiento y una notificación auténtica recibida con 200, procesada sin salida de stock. El pedido 46 completó después una aprobación auténtica: Webhook 20 recibido con 200, worker procesado, una salida de una unidad y comprobante PDF verificado sin descuento adicional. Aunque se ingresó OTHE en el 45, no se observó rechazo; quedan su estado final y el caso específico CONT. No se sustituyen por los casos con SDK interceptado. La guía de pagos conserva la evidencia; la acción final del checkout se realiza manualmente.
- **Sesión en navegador:** Bearer permanece en sessionStorage y es accesible a JavaScript. La revisión conservó este contrato para Postman. Una migración a cookies HttpOnly/Secure necesitaría CSRF, SameSite y pruebas específicas.
- **Conservación:** no se agregó purga automática de sesiones revocadas, pagos ni eventos; definir plazos y operación de limpieza antes de un servicio sostenido. Los logs actuales son de consola, no un sistema central con alertas/rotación.
- **Operación:** cuotas por proceso y una sola instancia local. La publicación requeriría proxy permitido explícitamente, HTTPS, store compartido de límites, aislamiento de infraestructura y revisión de accesos. No abrir el backend completo mediante el túnel.
- **SQL principal:** separar el usuario de aplicación del de migración antes de publicar. La demo ya dispone del rol restringido verificado; esta entrega no cambió credenciales de la instalación principal.
- **Cobertura:** no se ejecutó DAST completo, fuzzing general, auditoría de todas las dependencias transitivas ni revisión de todos los requisitos ASVS. Falta cerrar los casos manuales externos y registrar su evidencia real.
