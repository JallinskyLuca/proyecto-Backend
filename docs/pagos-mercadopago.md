# Mercado Pago de prueba: Checkout Pro con Orders API

La aplicación `App-Checkout-Pro-GEB-Hardware` ya fue creada por su propietario en el ambiente **Prueba**. Su Access Token fue aceptado por `/users/me`: vendedor argentino de prueba. El identificador del vendedor se guardó en `.env.demo`, sin publicar credenciales. **La integración ya está habilitada en la base demo aislada y la creación real de una order de prueba funcionó. Se acreditó una compra sandbox y se confirmó por conciliación directa, con una sola salida de inventario. Se validó un Webhook real de cancelación con firma corregida y procesamiento completo. La recepción de aprobación se verificó con una entrega controlada firmada, consulta real a Orders y repetición sin duplicar stock. La entrega histórica original de aprobación permanece con 401 en el panel; no se verificó un reenvío suyo desde el proveedor.**

**Cierre posterior de aprobación auténtica (02/12/2026):** el pedido **46** quedó `processed/accredited` en Mercado Pago y `confirmado/approved` localmente mediante el Webhook real **20**, recibido con 200 y procesado en un intento. Se consumió una reserva y se registró una única salida de una unidad. El comprobante PDF privado devolvió 200 sin otro descuento. Esto cierra la prueba de aprobación con notificación auténtica; el 401 del pedido anterior se conserva solo como antecedente histórico. El estado pendiente del pedido 45 y los escenarios de rechazo/CONT se detallan al final.

La implementación utiliza el cliente `Order` del SDK oficial de Node.js, fijado a 3.6.2. El proveedor devuelve `checkout_url`; GEB redirige al comprador a ese enlace. No se inicializa MercadoPago.js en el frontend y no se necesita Public Key para esta redirección. El backend no recibe tarjetas.

## Cambio desde Preferences

La preparación inicial usaba Preferences. Al crear la aplicación el panel advirtió su próxima discontinuación y se eligió **Checkout Pro vía Orders API**. La migración `012_checkout_orders.sql` adapta los identificadores y la cola sin modificar `011_pagos_demo.sql`, ya aplicada. Los posibles intentos anteriores quedan bloqueados; sus datos se conservan como historial y sus enlaces no se reutilizan. Para continuar uno de esos casos, cancelar la reserva pendiente y crear otro pedido.

`checkouts.orden_id` guarda el identificador remoto. `pagos.proveedor_id` identifica ahora una order, no un pago numérico de Payments. `webhook_eventos.recurso_id` identifica la order notificada. El cambio de proveedor mantuvo las 40 operaciones existentes; la incorporación posterior de [PDF](pdf-profesional.md) elevó el contrato a **42 operaciones HTTP**.

## Variables privadas

| Variable | Uso |
| --- | --- |
| `MP_HABILITADO` | `false` hasta terminar la configuración de prueba |
| `MP_ENTORNO_PRUEBA_CONFIRMADO` | Confirmación del propietario de que eligió Prueba |
| `MP_ACCESS_TOKEN` | Token privado del backend; nunca se envía al navegador |
| `MP_COLLECTOR_ID` | User ID del vendedor esperado; distinto del ID de aplicación |
| `MP_WEBHOOK_SECRET` | Firma secreta de Webhooks generada por el panel; mínimo 16 caracteres |
| `MP_PUBLIC_ORIGIN` | Origen HTTPS exacto del túnel temporal, sin ruta ni parámetros |

Las claves se guardan exclusivamente en `.env.demo`, ignorado por Git. `.env` configura el entorno principal y `.env.demo.example` es una plantilla pública sin claves. Poner valores con `#` o espacios entre comillas. La configuración exige `APP_MODE=demo`, PostgreSQL y `tienda_backend_demo`.

El Access Token de Prueba puede empezar con `APP_USR`, igual que uno de producción: el prefijo no demuestra el entorno. El código verifica el User ID, `site_id=MLA` y la marca `test_user` mediante `/users/me`; utiliza `testToken: true` en el SDK y acepta únicamente identificadores de order de prueba `ORDTST…`. Una respuesta de Orders no tiene por qué incluir `live_mode`: no se reutiliza la validación de Payments para este recurso. El Webhook sí exige `live_mode=false` y después consulta la order. [Credenciales oficiales](https://www.mercadopago.com.ar/developers/es/docs/checkout-pro-orders/resources/credentials).

## Gateway y Webhooks

La tienda demo escucha en `127.0.0.1:3012`. Otro servidor mínimo escucha en `127.0.0.1:3013`; el túnel apunta solamente a este gateway. No se expone el backend completo.

Preparación de esquema, con credenciales administrativas locales:

```powershell
npm run db:backup
npm run db:migrate
npm run demo:prepare
```

En terminales separadas:

```powershell
npm run demo:start
```

```powershell
npm run demo:gateway
```

Con `cloudflared` instalado desde la [guía oficial de Quick Tunnel](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/):

```powershell
cloudflared tunnel --url http://127.0.0.1:3013
```

En este equipo se descargó la versión portable oficial 2026.11.2 a `.local-data/tools/cloudflared.exe` y se verificaron su SHA-256 publicado y su firma válida de Cloudflare. Esa carpeta se ignora en Git; no se instaló un servicio del sistema. Para usar esa copia:

```powershell
& '.\.local-data\tools\cloudflared.exe' tunnel --no-autoupdate --protocol http2 --url http://127.0.0.1:3013
```

El túnel de esta sesión se abrió únicamente hacia 3013. Se comprobó desde su URL HTTPS que retorno responde 200 y catálogo, auth, Swagger y `.env.demo` responden 404. El origen y la firma de Webhooks ya se guardaron en el archivo privado y la integración se habilitó únicamente en la demo. El estado posterior de las notificaciones auténticas y controladas se detalla al final de esta guía.

1. Guardar el origen `https://…trycloudflare.com` obtenido en `MP_PUBLIC_ORIGIN`.
2. En la aplicación de Mercado Pago, abrir **Configuración de webhooks**, seleccionar **Prueba** y configurar `https://HOST-DEL-TUNEL.trycloudflare.com/api/webhooks/mercadopago`.
3. Seleccionar el evento **Order (Mercado Pago)**, guardar y copiar la firma secreta exclusivamente a `MP_WEBHOOK_SECRET`.
4. Revisar las variables, confirmar Prueba y establecer `MP_ENTORNO_PRUEBA_CONFIRMADO=true` y `MP_HABILITADO=true`. Reiniciar demo y gateway.
5. Ejecutar una simulación del panel con el ID de una order de prueba creada por esta demo; luego completar el recorrido real de prueba.

El gateway puede arrancar antes de habilitar pagos; el Webhook responderá 503 mientras estén deshabilitados. Solo sirve POST de Webhooks, página de retorno, CSS y logo. Auth, catálogo, administración, Swagger y archivos privados responden 404. No poner un login interactivo delante del Webhook: su autenticación es HMAC.

Quick Tunnel es gratuito, temporal y no requiere dominio comprado; su dirección cambia al reiniciar. Si cambia, actualizar archivo, panel y procesos; iniciar un pedido nuevo. Cualquiera con la URL puede alcanzar las pocas rutas del gateway. Detenerlo al terminar la demostración.

## Creación y consulta de la order

1. El usuario confirma el carrito y obtiene un pedido con copia de precios y reserva de 15 minutos.
2. **Pagar de prueba** envía `{}` a `POST /api/pedidos/:id/checkout`. Solo el propietario puede hacerlo; no acepta importes, URLs, credenciales o estados del cliente.
3. El backend verifica el vendedor y registra un único intento local. Envía `POST /v1/orders` con `type=online`, `processing_mode=manual`, `capture_mode=automatic_async`, importes decimales como strings, ítems y referencia `geb-demo-UUID`. La captura asíncrona admite estados intermedios; esos estados no confirman inventario.
4. `X-Idempotency-Key` usa el UUID privado del pedido y se conserva para ese intento. Las respuestas desconocidas se recuperan mediante búsqueda y GET; no se repite el POST. Las llamadas externas no mantienen bloqueos SQL.
5. `expiration_time` usa una duración ISO 8601 con 30 segundos de margen respecto de la reserva. Si queda menos de un minuto, se rechaza iniciar el checkout. La respuesta debe tener vigencia compatible; el margen no extiende la reserva.
6. Se valida ID de prueba, vendedor, país, moneda, total exacto, referencia, productos, cantidades, precios y URL oficial vinculada al mismo `order_id`. La web recibe únicamente URL y etiqueta demo; no recibe `client_token` ni el Access Token.
7. **Consultar pago** obtiene `GET /v1/orders/{id}`. Si se perdió la respuesta inicial, busca por referencia en el intervalo fijo de creación de la reserva, limitado a cinco resultados, y consulta cada order.

Se configura una cuota y se solicitan excluir medios offline y otros tipos. La demo solo confirma una transacción de tarjeta de crédito/débito de prueba, en una cuota, acreditada por el importe completo. Otros medios, pagos múltiples o parciales pasan a revisión. No se envían email, domicilio, documento ni datos de la cuenta GEB al proveedor; el comprador completa lo necesario en el checkout. [Contrato de Checkout Pro con Orders](https://www.mercadopago.com.ar/developers/es/docs/checkout-pro-orders/create-order), [vigencia](https://www.mercadopago.com.ar/developers/es/docs/checkout-pro-orders/additional-settings/define-order-validity).

## Confirmación e inventario

| Estado consultado en Orders | Estado de pago normalizado en GEB | Efecto |
| --- | --- | --- |
| `created` | `pending` | Espera al comprador |
| `processing` | `in_process` | No confirma stock |
| `action_required` | `authorized` | Una autorización no es acreditación |
| `failed` | `rejected` | No confirma; cancelar reserva y crear pedido nuevo para otro intento |
| `canceled` | `cancelled` | No confirma; la reserva se libera al cancelar localmente o vencer |
| `processed` + `accredited` | `approved` | Confirma solo si todas las comprobaciones y la reserva son válidas |
| `refunded` | `refunded` | Revisión; no repone stock automáticamente |
| Estado desconocido, devolución parcial o contracargo | `desconocido` o estado observado | Revisión |

Para aprobar se exige exactamente una transacción `PAY…` con `status=processed`, `status_detail=accredited`, `amount` y `paid_amount` iguales al total, `total_paid_amount` completo y ausencia de reembolsos o contracargos. No se confía en el estado enviado por el navegador ni en el cuerpo del Webhook. [Estados oficiales](https://www.mercadopago.com.ar/developers/es/docs/checkout-pro-orders/payment-management/status/order-status).

La confirmación bloquea el pedido y los productos por ID ascendente, vuelve a verificar reserva y stock, crea una salida por línea, consume reservas y confirma el pedido en una sola transacción SQL. El índice único pedido/producto impide dos movimientos. Repeticiones y actualizaciones antiguas no descuentan otra vez. Una aprobación después de vencer o cancelar, otra order acreditada para la misma referencia o datos incoherentes pasan a `en_revision`. No hay reembolsos automáticos ni reposición automática de inventario.

`verificado` indica coherencia del recurso consultado; no significa que un pago pendiente esté aprobado. El estado de pedido indica el resultado local.

## Notificaciones y recuperación

`POST /api/webhooks/mercadopago?data.id=ORDTST…` no usa JWT. Exige `x-signature`, `x-request-id`, HMAC válido mediante el SDK (con `data.id` en minúsculas al construir el manifiesto) y timestamp dentro de cinco minutos, en segundos o milisegundos. Solo recibe `type=order`, `live_mode=false`, vendedor esperado y `data.id` coincidente con la query firmada.

La notificación se persiste antes de responder 200. Una clave SHA-256 del recurso/request/timestamp deduplica la misma recepción. El worker reclama trabajos con lease y `SKIP LOCKED`; consulta la order fuera de SQL, procesa un máximo de cuatro trabajos por ciclo y reintenta hasta ocho veces con espera creciente. Los trabajos interrumpidos se recuperan después de 45 segundos. No se guardan el cuerpo completo del proveedor, datos de tarjeta ni secretos. La firma autentica la recepción; la consulta posterior determina el estado financiero. [Configuración oficial de notificaciones](https://www.mercadopago.com.ar/developers/es/docs/checkout-pro-orders/notifications).

La página de retorno no interpreta `status=approved`, IDs o tokens de la URL como prueba: enlaza a **Mis pedidos** local. Es posible regresar antes del Webhook; el pedido se conserva hasta consultar su resultado.

Los tres endpoints de pagos mantienen sus límites: checkout y conciliación comparten cinco solicitudes/minuto/cuenta, además del límite de pedidos por IP. Webhooks tiene 120/minuto/IP en la aplicación; en el gateway se aplica a todo el tráfico del túnel, ya que conserva `trust proxy=false` y descarta las cabeceras de IP reenviada. El gateway limita JSON a 20 kb. Los agotados quedan para diagnóstico y conciliación manual del propietario; no hay un endpoint público de reejecución.

## Prueba completa pendiente

Las comprobaciones temporales con el SDK interceptado localmente y PostgreSQL demo verificaron importes string, clave de idempotencia, checkout único, recuperación por búsqueda sin repetir POST, aislamiento del propietario, aprobación concurrente con una sola salida, actualización antigua, rechazo, acreditación parcial, importe incorrecto, aprobación tardía, firma inválida, deduplicación y procesamiento de cola. Los registros sintéticos se eliminaron; un hash de productos, usuarios, movimientos, pedidos, checkouts, pagos y eventos confirmó que los datos previos de la demo se conservaron. Esto no constituye una prueba del checkout real de Mercado Pago.

Con la integración habilitada, abrir una ventana privada sin sesión de Mercado Pago, iniciar sesión solamente en GEB y crear un pedido demo. Pagar en el checkout alojado usando las tarjetas oficiales del panel: el nombre de titular permite simular aprobación, rechazo y pendiente. No hace falta una cuenta comprador de prueba; si solicita email, la guía actual permite cualquier dirección válida, pero durante esta prueba se observaron rechazos al mezclar correo/sesión de cuenta real con vendedor de prueba. Verificar primero un comprador de prueba y no usar una sesión real de Mercado Pago. [Guía oficial de pruebas](https://www.mercadopago.com.ar/developers/es/docs/checkout-pro-orders/integration-test/test-purchase-with-card).

Comprobar aprobado, rechazado, pendiente, retorno antes del Webhook, notificación repetida, firma falsa y stock. El acceso exitoso a `/users/me` comprueba la credencial, pero no sustituye ese recorrido. El proyecto sigue siendo una demo educativa local y no está habilitado para cobros reales. El [PDF profesional](pdf-profesional.md) ya está implementado. La [revisión de seguridad](seguridad-owasp.md) conserva la distinción entre pruebas controladas y resultados del proveedor.


### Incidencias observadas durante la prueba externa (02/12/2026)

El proveedor creó una order ORDTST y abrió el checkout para un pedido demo de $4.500. Se observaron rechazos de correo corporativo y de partes real/prueba antes de que apareciera una transacción en la order. La consulta a Orders seguía en created, sin pagos registrados; no hubo movimientos de salida asociados al pedido. El propietario indicó que abrió el enlace en su navegador habitual y usó un correo personal. Una sesión o un correo asociado a una cuenta real puede explicar el rechazo; no se ha aislado cuál de los dos factores lo causó. Continuar en un navegador sin sesión y verificar la identidad de prueba del comprador; no cambiar a credenciales de producción ni quitar los controles del backend. La reserva inicial venció durante el diagnóstico y debe reemplazarse antes de otro intento.

La repetición en el navegador integrado, como invitado y con el correo indicado por el propietario, volvió a mostrar el rechazo de correo corporativo. Esto no permite atribuir el problema únicamente a la sesión de Chrome. Se comprobó que el vendedor es test_user, argentino, activo y habilitado para vender, y que la identidad coincide al consultar con y sin el encabezado de prueba. La siguiente comprobación requiere identificar un comprador sandbox del panel para aislar la incompatibilidad. La documentación de Orders indica que normalmente no exige crear comprador; este paso se usa como diagnóstico de los rechazos observados, no como garantía de solución. El pedido de ese intento siguió en created en Mercado Pago, sin transacciones ni salidas locales.

### Acreditación sandbox y ajuste de Webhooks

Con el comprador de prueba identificado en el panel se logró iniciar sesión mediante el código sandbox, seleccionar su tarjeta ficticia y acreditar $4.500 ARS en una cuota. Orders devolvió processed/accredited y el importe completo. La conciliación autenticada del pedido 34 lo dejó confirmado, con una reserva consumida, una salida y una unidad descontada de la base demo.

Las notificaciones llegaron al gateway pero fueron rechazadas con 401. Se corrigió la normalización del ID alfanumérico a minúsculas para el HMAC; el SDK 3.6.2 no la realiza por sí mismo. El ID se conserva en mayúsculas para consultar y almacenar la order. Se verificaron firmas válidas, falsas, timestamp vencido y cuerpos alterados; las falsas siguen devolviendo 401 a través del túnel. Los rechazos registran motivos constantes sin secretos ni cuerpo completo. [Regla documentada para notificaciones de orders](https://www.mercadopago.com.ar/developers/en/docs/wallet-connect/notifications).

Se descartaron las cabeceras de IP reenviada en el gateway, que escucha solo en loopback: mantiene un límite agregado del túnel y evita interpretar una IP suministrada por el cliente. No se cambió la política de proxy de la aplicación principal. Falta reenviar una notificación del proveedor para confirmar este ajuste contra su firma real y verificar que no repita el movimiento ya registrado.

Se recibió un reenvío real del proveedor con acción order.canceled de la primera reserva vencida: respuesta 200, recepción durable y worker procesado en un intento, sin error y sin salida de inventario. Los pedidos de diagnóstico 32 y 33 conservaron cero salidas; el pedido pagado 34 permaneció confirmado con exactamente una salida y una unidad. La sesión temporal GEB se cerró y sus credenciales locales se retiraron del archivo de contexto; el registro demo del pedido se conserva como evidencia. Queda verificar el reenvío específico order.processed del pedido 34.

### Cierre de la comprobación del evento aprobado

El detalle del panel mostrado por el propietario no expuso un botón de reenvío; no se siguió solicitando copiar el JSON ni se afirmó que el reenvío existiera en esa vista. Se ejecutó una prueba controlada contra el gateway HTTPS con el ID del pedido acreditado, un request-id de QA y HMAC calculado localmente. **No fue un reenvío de Mercado Pago.** Se envió dos veces la misma recepción: ambas respondieron 200, se conservó una sola recepción (ID 14) y el worker la procesó en un intento, consultando la order real en el proveedor. El pedido 34 permaneció confirmado y el número de salidas se mantuvo en uno antes y después.

Evidencia diferenciada: acreditación real en sandbox; conciliación real; dos cancelaciones notificadas por el proveedor y procesadas; aprobación recibida mediante prueba controlada con consulta real; duplicado deduplicado. No se declara entregado por Mercado Pago el evento original order.processed que figura con 401 histórico. Los escenarios de rechazo/pendiente continúan verificados con respuestas controladas, sin afirmar su ejecución externa completa. No se efectuaron cobros reales.

## Revisión de seguridad posterior (02/12/2026)

Se volvió a verificar el flujo con SDK interceptado: pendiente/rechazo, proveedor no disponible, respuesta de creación perdida, recuperación sin otro POST, duplicados concurrentes, actualización antigua, importe/vendedor incorrectos, pagos parciales/múltiples y aprobación tardía. Las fixtures se retiraron y se confirmó que los registros anteriores quedaron iguales. No se generaron pagos externos durante esa comprobación.

El gateway reiniciado admite el hostname exacto del túnel configurado, conserva HMAC como autenticación y sigue respondiendo 200 en retorno y 404 para catálogo/archivos privados a través de HTTPS. La orden anterior continúa processed/accredited por $4.500 en una consulta de lectura.

El plan externo incluye **OTHE** (rechazo), **CONT** (pendiente) y **APRO** (aprobación). APRO ya se verificó con el pedido 46 y su notificación auténtica después del ajuste de firma. El intento OTHE del pedido 45 mostró procesamiento, por lo que aún no prueba un rechazo; el caso específico CONT sigue pendiente. Cada intento debe tener su propio pedido/reserva vigente. Esos nombres son escenarios oficiales de [tarjetas de prueba de Checkout Pro Orders](https://www.mercadopago.com.ar/developers/en/docs/checkout-pro-orders/integration-test/test-purchase-with-card?scope=prod). El backend no ofrece un endpoint que invente aprobaciones.

Se preparó el pedido demo **45**, por $4.500, con una cuenta GEB de revisión y el comprador sandbox ya autenticado en el navegador integrado. La nueva tarjeta usa el titular OTHE, una cuota y datos oficiales ficticios. Quedó en **Revisá tu pago**, pendiente de la acción manual Pagar; no se declara ejecutado ni rechazado todavía. Si la reserva vence antes de continuar, se necesita otro pedido vigente. Las credenciales GEB de este recorrido permanecen únicamente en el contexto local ignorado por Git y se retirarán al cerrar las pruebas externas.

### Resultado observado del pedido 45

El propietario confirmó el intento y el checkout mostró **Estamos procesando tu pago**. La consulta real a Orders devolvió `processing / in_process`, con una transacción por $4.500. La notificación auténtica se recibió con **200**, se conservó como evento 19 y el worker la procesó en un intento, sin error. El pago local quedó `in_process`, verificado, y el pedido continuó pendiente: **cero salidas**, stock físico del producto 20 igual a nueve unidades. No se inició otro pago ni se forzó una aprobación/rechazo.

Aunque se ingresó OTHE, este resultado no prueba todavía un rechazo. Constituye evidencia externa del manejo de un pago en procesamiento y de su Webhook auténtico. Queda el estado final de este intento; la aprobación nueva con notificación auténtica se completó después mediante el pedido 46; no se marca como ejecutado el escenario específico CONT. No se recomienda reintentar mientras el resultado sea desconocido. Si la reserva vence y luego llega una aprobación, el diseño lleva el pedido a revisión sin descontar stock automáticamente.

Durante esta recepción se detectó que el nuevo limitador agregado del gateway se ejecutaba antes de descartar las cabeceras de IP reenviada. No impidió la recepción 200 ni cambió la IP usada, pero produjo un aviso de configuración. Se adelantó el descarte para que todos los limitadores usen únicamente el socket, manteniendo `trust proxy=false`.

El propietario aportó posteriormente el cuerpo del evento `order.transaction_attempt_failed` del mismo recurso. Aunque el nombre identifica un fallo de intento, el cuerpo conservaba orden y transacción en `processing/in_process`. Una nueva consulta directa a Orders confirmó ese mismo estado, con fecha de actualización coincidente con el evento. Localmente seguía `in_process`, reserva activa, cero salidas y stock físico nueve. La cola conserva el evento 19 procesado sin error; no se considera una recepción adicional solo por copiar el cuerpo en el chat. El backend decide consultando el recurso del proveedor, no convirtiendo el nombre de la acción en un rechazo definitivo. [Significado oficial de los estados](https://www.mercadopago.com.ar/developers/es/docs/checkout-pro-orders/payment-management/status/order-status?scope=prod).

Se preparó el pedido demo **46**, separado del 45, por $4.500 para la prueba de aprobación con titular APRO. El pedido 45 no se reintentó, canceló ni alteró. El nuevo checkout es otro escenario de revisión y todavía requiere confirmar manualmente la simulación; no se declara aprobado ni recibido su Webhook antes de observarlo. Ambos contextos de revisión se mantienen en archivos privados separados.

### Aprobación auténtica del pedido 46

El propietario completó manualmente el checkout con la tarjeta ficticia y titular APRO. La consulta directa a Orders devolvió **processed/accredited**, total y total pagado **4500.00 ARS**, con una transacción acreditada por el importe completo.

El gateway recibió la notificación auténtica con **200**. La recepción **20** quedó procesada en **un intento**, sin error. El log del worker vincula esa recepción con el pedido 46; no se invocó conciliación manual para confirmarlo. El pedido quedó **confirmado**, pago **approved/verificado**, reserva **consumida**, **un movimiento de salida y una unidad**. Stock físico del producto 20: **8** (antes: 9).

La descarga autenticada de `GET /api/pedidos/46/pdf` devolvió **200 application/pdf** y un binario PDF válido. Después de descargarlo, las salidas seguían siendo una y el stock ocho. Los registros demo se conservan como evidencia. No se efectuaron cobros reales.

Queda cerrado el recorrido externo de aprobación → Webhook firmado → consulta del recurso → confirmación → salida única → comprobante. El pedido 45 es un intento independiente: su última consulta seguía en procesamiento. Falta observar su resultado final y completar rechazo/CONT sin declararlos ejecutados por inferencia.

En la comprobación posterior de pendientes, el pedido 45 ya figuraba **vencido localmente**, con cero salidas, mientras Orders continuaba en `processing/in_process`. El vencimiento de la reserva no equivale a una cancelación del pago remoto. El pedido 46 conservaba `confirmado/approved`, una salida y `processed/accredited` en el proveedor. No se reintentó ninguno de los pagos.

### Preparación final del rechazo externo

Se creó el pedido independiente **49**, por **4500.00 ARS**, para simular **FUND** (fondos insuficientes) con una tarjeta ficticia oficial. El checkout está creado; al publicar esta evidencia todavía **no se había ejecutado el pago**. El resultado requiere consultar Orders y observar su Webhook, además de comprobar cero salidas. FUND es uno de los [escenarios oficiales de Checkout Pro Orders](https://www.mercadopago.com.ar/developers/es/docs/checkout-pro-orders/integration-test/test-purchase-with-card?scope=prod); ingresarlo no sustituye comprobar el resultado real.

Se revocaron las sesiones de la cuenta GEB de QA y se retiraron sus contraseñas, tokens y email de los cuatro contextos privados de las pruebas de pagos. Se conservan IDs/evidencia y registros demo históricos; no se modificaron credenciales personales. El [cierre de entrega](entrega-final.md) reúne el recorrido, las comprobaciones y los límites que conviene explicar en el curso.
