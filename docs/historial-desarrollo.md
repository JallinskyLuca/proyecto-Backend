# Historial de desarrollo

El 02/12/2026 se completó la aprobación externa del pedido 46: Orders processed/accredited, Webhook auténtico 20 recibido con 200 y worker procesado en un intento. Confirmación automática sin conciliación manual, reserva consumida, una salida de una unidad y stock de nueve a ocho. El comprobante privado se descargó con 200 sin otro movimiento. Queda cerrada la prueba de aprobación con notificación auténtica; el intento 45 y los escenarios de rechazo/CONT conservan su estado separado.

El 02/12/2026 el intento sandbox del pedido 45, preparado con titular OTHE, devolvió `processing/in_process`. Su Webhook auténtico respondió 200 y el evento 19 se procesó en un intento: pedido pendiente, pago verificado y cero salidas. No se lo declaró rechazado. Se corrigió además el orden de descarte de cabeceras reenviadas antes del limitador agregado del gateway; la recepción anterior ya había sido exitosa.

El 02/12/2026 se completó la [revisión local de seguridad OWASP](seguridad-owasp.md): Host/origen controlados, cuerpos JSON sin compresión, cuota general de API, cabeceras/caché, tiempos de recepción HTTP y logs acotados. Se redujo la diferencia de costo de login con email inexistente. Pasaron 67 comprobaciones HTTP y casos adicionales de pagos con SDK interceptado; se retiraron las fixtures y se verificó la conservación de los registros previos. Auditoría npm: cero avisos. Swagger 1.7.0 conserva 42 operaciones. La validación externa pendiente de Mercado Pago se mantiene diferenciada.

El 02/12/2026 se implementó el [PDF profesional GEB](pdf-profesional.md): cotización pública validada y comprobante privado de pedidos demo confirmados. PDFKit 0.21.0, Manrope con licencia OFL, logo, tablas, totales exactos, observaciones y paginación. Se verificaron permisos con dos usuarios descartables, precios históricos, cuota, stock intacto, render de 11 páginas y descargas en el navegador integrado. Swagger 1.6.0 y Postman alcanzan 42 operaciones; no se incorporó una suite permanente.

El 02/12/2026 se completó una compra aprobada en sandbox con el comprador de prueba del panel. El pedido 34 se confirmó mediante consulta a Orders, con una salida y una unidad de stock demo. Se corrigió la normalización HMAC y el gateway recibió y procesó dos cancelaciones auténticas. Una prueba controlada de aprobación, enviada dos veces al gateway HTTPS, dio 200 en ambos casos, una sola recepción y ningún movimiento adicional. La entrega histórica original de la aprobación no se pudo reenviar desde los controles mostrados del panel y no se presenta como entregada por el proveedor. La evidencia y sus límites están en pagos-mercadopago.md.

El 02/12/2026 se migró Checkout Pro de Preferences a Orders API tras el aviso de discontinuación del panel. La migración 012 adapta identificadores y cola sin modificar las anteriores. Se actualizaron Swagger 1.5.0 y Postman, manteniendo 40 operaciones. El proveedor aceptó la credencial de Prueba y se comprobó el vendedor argentino de prueba sin publicar claves. Las pruebas temporales con SDK controlado y PostgreSQL demo verificaron idempotencia, firmas, recuperación y salida única; se retiraron los datos sintéticos y se conservaron los existentes. Posteriormente se configuraron firma y gateway HTTPS y se creó una order real ORDTST; el checkout abrió con tarjeta ficticia. El pago fue bloqueado por correo/identidad real mezclada con prueba, sin transacciones registradas ni salidas de stock. Falta completar la acreditación y recepción del Webhook en un contexto comprador de prueba.

Este registro resume las etapas del proyecto. Las instrucciones vigentes están en el [README](../README.md) y el [manual completo](guia-proyecto.md). Las versiones anteriores del código y de la documentación se conservan en Git.

El 30/11/2026 se contrastó la etapa 21 con la referencia de creación de preferencias aportada por el propietario: referencia externa sin dos puntos, URLs oficiales `.com`/`.com.ar` con validación compartida y aclaración de que saldo/wallet pueden seguir disponibles. Se verificó el contrato con un proveedor controlado local; los pagos permanecen deshabilitados hasta configurar y probar el sandbox.

| Etapa | Cambio principal |
| --- | --- |
| 1 | Dependencias coherentes y configuración del entorno |
| 2 | Validaciones de entrada y errores JSON uniformes |
| 3 | Roles, Bearer y límite de intentos de autenticación |
| 4 | Separación de rutas, controladores, servicios y repositorios |
| 5 | PostgreSQL, migraciones e importación del recorrido JSON |
| 6 | Búsqueda, filtros, orden y paginación |
| 7 | Frontend GEB Hardware, registro, login y administración |
| 8 | Metadatos de productos y baja reversible |
| 9 | Categorías relacionadas por identificador |
| 10 | Stock con entradas, salidas e historial |
| 11 | Sesiones revocables y cambio de contraseña |
| 12 | Catálogo de 25 ejemplos, datos privados separados y respaldos |
| 13 | Armador básico de CPU, motherboard y RAM; 28 productos y seis fichas |
| 14 | OpenAPI/Swagger, diagramas, guion de presentación y consolidación en Git |
| 15 | Manual completo en PDF y simplificación para el alcance del curso |
| 16 | Armador ampliado, cooler incluido por presentación, presupuesto, almacenamiento y Mis PCs privadas (27/11/2026) |
| 17 | [Armador visual por pasos](diseno-armador.md), tarjetas, selección lateral, búsqueda y resumen final (27/11/2026) |
| 18 | Corrección del desborde móvil del armador, pasos sin desplazamiento lateral y plataforma DDR4/DDR5 validada y conservada en Mis PCs (27/11/2026) |
| 19 | [Demo aislada y carrito](carrito-demo.md): selección visitante/cuenta, integración con catálogo y armador, importes exactos, versión transaccional, controles iniciales OWASP y 33 operaciones documentadas (28/11/2026). Pedidos, pagos y nuevo PDF pendientes. |
| 20 | [Pedidos y reservas demo](pedidos-reservas.md): revisión de precios, confirmación idempotente, copia histórica, stock disponible, cancelación y vencimientos recuperables; Mis pedidos responsive y 37 operaciones documentadas (28/11/2026). Mercado Pago y PDF profesional pendientes. |
| 21 | [Integración de Mercado Pago de prueba](pagos-mercadopago.md): SDK oficial, checkout único, webhook firmado y durable, consulta al proveedor, confirmación transaccional con salida única, estados y gateway separado; 40 operaciones (30/11/2026). Pruebas locales completas con proveedor controlado; activación y prueba real de sandbox pendientes de crear/configurar la aplicación del propietario. |
| 22 | [PDF profesional GEB](pdf-profesional.md): cotización del armador y comprobante demo privado, descargas móviles, precios actuales/históricos, límites de recursos y 42 operaciones (02/12/2026). |
| 23 | [Revisión OWASP local](seguridad-owasp.md): protección HTTP, autenticación, permisos, integridad de pagos y evidencia temporal; Swagger 1.7.0 y 42 operaciones (02/12/2026). |

La etapa 14 incorporó herramientas automáticas de verificación. En la etapa 15, a pedido del propietario, se retiraron los tests, el workflow de CI, los scripts asociados y sus dependencias. Postman quedó como una colección manual. Las validaciones funcionales de la API y las reglas de seguridad se conservaron.

El [registro de limpieza](limpieza.md) detalla lo retirado y lo conservado. El commit anterior a esta simplificación, `8a4406c`, conserva la versión completa de las etapas previas.

Material del curso: [DiegoBottegoni/puerta18-backend](https://github.com/DiegoBottegoni/puerta18-backend). Proyecto: [JallinskyLuca/proyecto-Backend](https://github.com/JallinskyLuca/proyecto-Backend).
