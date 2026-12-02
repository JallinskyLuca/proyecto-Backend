# Plan: carrito, compra simulada, PDF GEB y seguridad

Plan inicial: **27/11/2026**. Actualizado: **02/12/2026**. Estado: **etapas 0, 1 y 2 implementadas**; etapa 3 implementada con acreditación real en sandbox, conciliación y salida única verificadas; Webhooks reales de cancelación, procesamiento y aprobación procesados, además de duplicados controlados. La entrega original del Webhook de aprobación sigue con 401 histórico. El pedido 45 ya verificó un pago externo en procesamiento y su Webhook auténtico 200; el pedido 46 completó una aprobación nueva auténtica con Webhook 200, salida única y comprobante. Faltan el rechazo, el estado final del 45 y el caso específico CONT. Etapa 4 de PDF profesional implementada y verificada: [guía](pdf-profesional.md). Revisión local de etapa 5 completada: [matriz OWASP](seguridad-owasp.md); escenarios externos de pago pendientes. [Carrito](carrito-demo.md), [pedidos/reservas](pedidos-reservas.md) y [pagos de prueba: alcance y pendientes](pagos-mercadopago.md).

## Objetivo y alcance

Completar un recorrido educativo: catálogo o armador → carrito → revisión del pedido → pago de prueba en Mercado Pago → resultado verificado → comprobante PDF.

Se mantiene Node.js, Express, PostgreSQL y el frontend actual, con prioridad para celular. No se incorpora React, una arquitectura de microservicios ni infraestructura paga. Se conserva la separación existente entre rutas, controladores, servicios y repositorios.

El PDF principal de este plan es **la cotización del armador**. Su diseño se reutilizará en el comprobante de compra simulada. El manual técnico del proyecto es otro documento.

Las pruebas de compra usarán una base de demostración separada, con usuarios y stock ficticios. No se descuenta el inventario del proyecto principal ni se utilizan tarjetas o pagos reales. El alcance inicial incluye productos individuales y piezas del armador; no incluye envíos, impuestos calculados, cupones, cuotas propias, facturación fiscal ni devoluciones reales.

## Punto de partida del plan (27/11/2026)

- Había 25 operaciones documentadas en Swagger, sin carrito, pedidos ni integración de pagos. Actualmente son **42**, con carrito, pedidos demo y rutas de pagos de prueba; la integración de pagos ya está activada solo en demo y tiene una compra sandbox acreditada; restan los escenarios externos indicados y los requisitos de una eventual publicación; la revisión local de seguridad está documentada.
- Al iniciar el plan la cotización usaba `window.print()`. Ahora hay un generador PDF en el servidor y se conserva Imprimir.
- El isotipo GEB está disponible en `public/catalogo/assets/branding/favicon-geb.png`.
- Existen bcrypt, JWT con algoritmo explícito, sesiones revocables, control de administrador y límite de intentos de login.
- Se validan campos permitidos, los precios se consultan en el servidor y las consultas SQL usan parámetros.
- El inventario ya tiene transacciones, bloqueo `FOR UPDATE` y movimientos de entrada/salida. Todavía no tiene reservas asociadas a pedidos.
- Hay CSP para el catálogo, escape de texto y respuestas de error sin trazas internas. Los nuevos módulos necesitarán controles equivalentes.

Estos controles son una base para revisar y ampliar, no una certificación de cumplimiento OWASP.

## Etapas y entregables

| Etapa | Trabajo | Resultado para revisar |
| --- | --- | --- |
| 0 | Entorno demo y base de seguridad | Configuración que impida compras reales, base aislada, permisos y límites definidos. |
| 1 | Carrito | Agregar, cambiar cantidades, quitar, conservar la selección y ver el total calculado por el backend. |
| 2 | Pedidos y reservas | Pedido con precios congelados, reservas de stock, vencimiento y pantalla Mis pedidos. |
| 3 | Mercado Pago de prueba | Checkout Pro, notificaciones verificadas y estados de pago conciliados. |
| 4 | PDF profesional GEB | Descarga de cotización y comprobante demo con logo, tablas, totales y paginación. |
| 5 | Verificación y documentación | Recorrido manual en Postman, revisión móvil, evidencias y README/Swagger actualizados. |

**Estado del primer bloque:** etapas 0 y 1 completas y verificadas. El modo demo usa una base fija separada, rol limitado y compras deshabilitadas; la configuración de Mercado Pago y las URL públicas se incorporarán en su etapa. La etapa 5 se realiza por entrega: el carrito ya tiene Swagger, Postman, revisión móvil y evidencia; la verificación integral de pagos y seguridad sigue pendiente. El bloque PDF ya tiene su evidencia documentada.

**Segundo bloque completo:** etapa 2 implementada con migración `010_pedidos_reservas.sql`, revisión de precios, confirmación idempotente, reservas por 15 minutos, cancelación y recuperación de vencimientos. Mis pedidos está disponible en la demo. Incluye documentación, Postman, revisión móvil y comprobaciones temporales de concurrencia; no se agregó un pago ficticio que declare aprobaciones sin proveedor.

**Tercer bloque, implementación y alcance verificado:** migraciones `011_pagos_demo.sql` y `012_checkout_orders.sql`, SDK oficial fijado a 3.6.2, intento único, Webhook firmado y durable, consulta del recurso, salida única, estados y gateway mínimo. Verificado con respuestas controladas del SDK y una compra real de prueba de $4.500 con comprador sandbox. El pedido quedó confirmado con una salida de una unidad. Dos notificaciones auténticas de cancelación se procesaron y una aprobación controlada enviada dos veces produjo una recepción y ningún descuento adicional. La integración está habilitada únicamente en la demo; no se presenta como entregado el Webhook original de aprobación ni se declaran ejecutados todos los escenarios externos de rechazo/pendiente. [Guía de activación y evidencia](pagos-mercadopago.md).

La seguridad se implementa en cada etapa. El PDF de cotización puede adelantarse después de la etapa 0 porque no depende de los pagos; el comprobante de pedido sí depende de ellos.

## Etapa 0: entorno y protección inicial

1. Respaldar el proyecto antes de aplicar migraciones y mantener intactas las ya ejecutadas.
2. Crear una base separada, por ejemplo `tienda_backend_demo`, mediante las migraciones. Cargar productos públicos o ejemplos y unidades ficticias explícitas. No copiar usuarios, sesiones ni secretos del entorno principal.
3. Preparar un archivo privado de configuración demo y un ejemplo sin credenciales. Definir modo demo, origen público permitido, URL de retorno, expiración de reservas y límites de cantidades/peticiones.
4. El módulo de compra requiere PostgreSQL. No duplicar por ahora reservas y pagos en el almacenamiento JSON alternativo; las funciones actuales que lo usan se conservan.
5. Rechazar el inicio de la integración si falta la configuración de prueba. La selección de credenciales se comprueba en el panel oficial; no se asume el entorno solo por el prefijo del token.
6. Mantener las claves de Mercado Pago y de Webhooks exclusivamente en el servidor. No se ingresan en el chat, frontend, URL, PDF, repositorio ni exportaciones de Postman.
7. Mostrar en carrito, checkout, resultados y comprobantes una indicación clara de **compra simulada**.

**Aceptación:** el recorrido de pagos no funciona con una configuración incompleta; ningún pedido de la demo escribe en la base principal.

## Etapa 1: carrito sencillo y persistente

### Experiencia

- Botón Agregar al carrito en catálogo y detalle, y contador accesible en la cabecera.
- En el armador, agregar las piezas seleccionadas desde una cotización revisada. Una combinación incompatible no se presenta como una PC lista para comprar; si está incompleta, se informa que se agregan piezas, no un equipo completo.
- El cooler incluido no crea otra línea cobrable ni otra unidad de inventario. Los kits de RAM y unidades de disco respetan sus cantidades.
- Carrito en una columna en celular, con imagen, nombre, cantidad, quitar y subtotal. Barra inferior con total y acción para continuar, sin desplazamiento horizontal.
- Como visitante, conservar solo IDs y cantidades en almacenamiento local. Se puede armar el carrito sin iniciar sesión; la cuenta se solicita al continuar con la compra simulada.
- Al ingresar, sincronizar con el carrito privado del servidor. Para productos repetidos se propone conservar la mayor cantidad de ambos carritos, con límite y aviso, evitando sumarlas otra vez ante un reintento. Limpiar el borrador local solamente después de la confirmación del servidor.

### Backend

- Carrito asociado al usuario autenticado; nunca aceptar `usuarioId` del cliente como prueba de propiedad.
- Recibir IDs y cantidades, comprobar productos activos y calcular importes en centavos. No aceptar precios, moneda, descuentos ni total enviados por el navegador.
- Propuesta inicial: hasta 30 productos distintos y de 1 a 10 unidades por producto, además del límite de stock disponible para comprar. Consolidar IDs repetidos antes de validar el límite.
- Permitir conservar en el carrito un producto sin stock, pero impedir continuar con una compra de ese artículo. Mostrar el motivo y cómo corregirlo.
- Volver a consultar precios y disponibilidad al abrir el carrito y al generar el pedido. Informar los cambios antes de confirmar el total.
- Los cambios de catálogo y la baja reversible no deben borrar un pedido histórico.

**Aceptación:** recargar conserva el carrito; el usuario A no puede ver ni modificar el del usuario B; alterar un precio en el navegador no cambia el total del servidor.

## Etapa 2: pedidos y stock sin duplicaciones

### Datos previstos

| Tabla nueva | Responsabilidad |
| --- | --- |
| `carritos` | Carrito activo por usuario, con versión/fecha para controlar ediciones simultáneas. |
| `carrito_items` | Producto y cantidad; combinación carrito/producto única. |
| `pedidos` | Propietario, entorno demo, estado, moneda, total congelado, vencimiento y clave idempotente de creación. |
| `pedido_items` | Copia de SKU, nombre, cantidad y precios al confirmar el pedido. |
| `reservas_stock` | Unidades reservadas por pedido/producto, vencimiento y estado. |
| `checkouts` | Un único intento de order por pedido y recuperación de respuesta desconocida. |
| `pagos` | Identificadores de pagos del proveedor y estado consultado. No almacena datos de tarjeta. |
| `webhook_eventos` | Recepción durable, deduplicación y reintentos de procesamiento. |

`carritos` y `carrito_items` existen mediante `009_carrito.sql`; `pedidos`, `pedido_items` y `reservas_stock`, mediante `010_pedidos_reservas.sql`. `011_pagos_demo.sql` incorpora `checkouts`, `pagos`, `webhook_eventos` y el vínculo único de movimientos al pedido; `012_checkout_orders.sql` adapta identificadores y cola a Orders conservando historial. La salida transaccional por pago fue verificada con recursos controlados y con una compra sandbox acreditada; los escenarios externos pendientes se detallan en la guía de pagos.

### Reglas de negocio

1. Crear el pedido dentro de una transacción, bloqueando los productos en un orden estable de IDs para reducir conflictos entre operaciones simultáneas.
2. Calcular **disponible = stock físico − reservas activas**. El carrito no reserva; el pedido pendiente sí. Una reserva inicial de 15 minutos es una propuesta configurable, a coordinar con el vencimiento del checkout.
3. Verificar de nuevo precios, producto activo y cantidades. Si el precio revisado ya cambió, informar el nuevo total y exigir una nueva confirmación antes de crear el pedido.
4. Guardar una copia inmutable de los artículos y el importe aceptado. El PDF y el historial de ese pedido usarán esa copia, aunque el catálogo cambie después.
5. Proteger la creación con una clave idempotente vinculada al usuario y al contenido: repetir la misma operación devuelve el mismo pedido; reutilizar la clave con otro contenido produce conflicto.
6. Tras confirmar el pago de prueba, consumir la reserva, registrar la salida y marcar el pedido en una única transacción local. Un duplicado no repite la salida.
7. Liberar reservas al cancelar o vencer. El vencimiento se verifica en la base, no depende de que el navegador siga abierto; un proceso del servidor recupera tareas pendientes al reiniciar.
8. Las salidas manuales de inventario también deben respetar las reservas activas. Catálogo, carrito y armador mostrarán disponibilidad considerando las reservas, conservando la distinción con stock físico del panel.
9. Si llega una aprobación después de liberar la reserva, conservar el pago y llevar el pedido a revisión: no provocar stock negativo ni confirmar entrega automáticamente.

Separar el estado del proveedor del estado local del pedido. Por ejemplo: pedido pendiente de pago, confirmado, cancelado, vencido o en revisión. Un intento rechazado no equivale a un pedido confirmado; volver de Mercado Pago tampoco lo confirma.

**Aceptación:** con una unidad disponible y dos compras simultáneas, solo una reserva tiene éxito. Repetir Confirmar no crea pedidos adicionales. Cancelar o vencer libera una sola vez la reserva.

## Etapa 3: Mercado Pago Developer en modo de prueba

### Modalidad elegida

Usar **Checkout Pro vía Orders API**, con el SDK oficial de Node.js y redirección al checkout alojado por Mercado Pago. La migración 012 adapta el código inicial de Preferences; se crea una order online de procesamiento manual y se utiliza su checkout_url. La [documentación oficial de Checkout Pro](https://www.mercadopago.com.ar/developers/es/docs/checkout-pro-orders/overview) describe la experiencia de pago alojada.

La aplicación del propietario ya está creada en Prueba y su token fue validado con el vendedor argentino de prueba. El comprador abre el checkout sin sesión de Mercado Pago en una ventana privada, con las tarjetas oficiales. [Pruebas de Checkout Pro Orders](https://www.mercadopago.com.ar/developers/es/docs/checkout-pro-orders/integration-test-introduction).

MVP: pago simulado con tarjeta y un solo medio. No habilitar combinaciones de medios ni pagos offline en esta etapa. Si aparecen pagos parciales o múltiples aprobaciones para un pedido, pasar a conciliación/revisión y no repetir movimientos de inventario.

### Recorrido y confirmación

1. El backend crea una order a partir del pedido reservado y su importe congelado; asocia la referencia interna del pedido.
2. El frontend recibe solamente la URL de checkout y los identificadores públicos necesarios. El Access Token permanece privado.
3. Las páginas de retorno muestran Consultando pago, Pendiente, Rechazado o Aprobado según el estado confirmado en el servidor. No confiar en parámetros como `status=approved` de la URL.
4. El webhook verifica la firma de Mercado Pago con el SDK oficial o la implementación HMAC documentada. Una firma inválida no actualiza pedidos. Véase [configuración y validación de notificaciones](https://www.mercadopago.com.ar/developers/es/docs/checkout-pro-orders/notifications).
5. Después de autenticar la notificación, registrar su recepción de forma durable y responder con rapidez. Procesarla con reintentos controlados, recuperables tras reiniciar. No responder como recibida si no pudo persistirse.
6. Consultar el pago en Mercado Pago usando su ID, en lugar de aceptar el cuerpo de la notificación como prueba suficiente. Verificar referencia, líneas, importe exacto, ARS, país ARG, vendedor esperado e ID de prueba ORDTST en la order consultada; ante diferencias, registrar revisión y no confirmar el pedido.
7. Deduplicar notificaciones, permitir nuevas actualizaciones del mismo pago y aplicar transiciones válidas. Un estado viejo o repetido no vuelve a descontar stock ni retrocede un pedido confirmado.
8. Mantener un único intento activo por pedido. Ante timeout al crear el checkout, tratar el resultado como desconocido y conciliar; no repetir ciegamente una creación que pudo haber llegado al proveedor. Utilizar idempotencia del proveedor solo donde esté documentada para el endpoint elegido, además de la protección local.
9. Reintentar consultas fallidas con límites y espera progresiva. No mantener bloqueos de inventario abiertos mientras se espera una respuesta de la API externa.

### Notificaciones desde Internet

Mercado Pago necesita llegar a una URL HTTPS accesible; no puede enviar un webhook a `localhost` de la computadora del alumno. Para la demostración se propone un [Quick Tunnel gratuito de Cloudflare](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/), temporal y sin dominio contratado.

Se utilizará solamente con el entorno y los datos demo. Limitar las rutas expuestas al recorrido necesario; dejar fuera administración, archivos privados y herramientas de mantenimiento. No poner una pantalla de login delante del webhook: la autenticación de ese endpoint es su firma. Configurar URLs de retorno/notificación desde una lista propia permitida y cerrar el túnel al terminar. Su dirección cambia al reiniciarlo y no tiene garantía de disponibilidad.

El código del gateway está disponible en el puerto 3013 y no monta catálogo, autenticación ni administración. La aplicación de prueba fue creada por el propietario y hay evidencia de pago sandbox, cancelaciones auténticas y aprobación controlada; los escenarios externos restantes se detallan en la guía de pagos.

**Aceptación:** probar aprobación, rechazo, pendiente, regreso antes del webhook, webhook repetido, firma falsa, proveedor caído, aprobación tardía e importe incorrecto. Solo una confirmación válida afecta el stock demo.

## Etapa 4: PDF profesional de GEB Hardware

### Implementación realizada

Se incorporó **PDFKit 0.21.0 en el backend Node.js** para ofrecer Descargar PDF directamente, conservando Imprimir como alternativa. [Archivos, uso y evidencia](pdf-profesional.md). Es una [biblioteca de generación de PDF en JavaScript](https://pdfkit.org/); la documentación incluye [texto y fuentes](https://pdfkit.org/docs/text.html) e [imágenes PNG/JPEG](https://pdfkit.org/docs/images.html).

El documento se genera con datos estructurados y una plantilla propia, no con HTML o URLs de imágenes enviados por el usuario. El logo y las fuentes son recursos locales controlados; Manrope 400/700 incluye su licencia OFL.

### Diseño

- A4 vertical, márgenes de aproximadamente 18 mm, fondo blanco y colores azul/turquesa de GEB.
- Encabezado con isotipo oficial y denominación GEB HARDWARE; escala proporcional, sin deformar la imagen.
- Título claro: Cotización de componentes o Comprobante de compra simulada.
- Referencia del documento, fecha/hora argentina, moneda, DDR4/DDR5 cuando corresponda y estado de la combinación/pedido.
- Tabla con SKU/modelo, cantidad, precio unitario y subtotal; importes alineados y calculados en centavos.
- Cooler incluido a $0 en una línea identificable, sin sumar otra unidad de inventario.
- Total destacado, presupuesto/saldo si existe y disponibilidad/observaciones en un bloque separado.
- Tipografía legible e incrustada; revisar su licencia y soporte de tildes antes de incorporarla.
- Pie con número de página, referencia y aclaración del tipo de documento. No presentar la simulación como factura fiscal.
- Encabezados de tabla repetidos, nombres largos ajustados y saltos de página sin cortar importes ni superponer filas. No depender de los encabezados/pies del navegador.

La cotización nueva vuelve a consultar el servidor y muestra su momento de cálculo. El comprobante de pedido usa la copia histórica almacenada, no recalcula los artículos con precios posteriores. Los documentos no contienen contraseñas, tokens ni información de otros usuarios.

**Aceptación:** revisar archivos renderizados de una y varias páginas, nombres largos, cooler incluido y faltante, configuración incompleta, importes grandes y comparación del total con la API. Verificar descarga desde celular y autorización del PDF de un pedido ajeno.

## Seguridad basada en OWASP

**Revisión local realizada el 02/12/2026:** [controles aplicados, 67 comprobaciones HTTP y límites](seguridad-owasp.md). Esta matriz inicial se complementa con la evidencia de esa guía; no implica certificación completa ni cierre de los escenarios externos del proveedor.

Usar [ASVS 5.0.0](https://owasp.org/www-project-application-security-verification-standard/) como catálogo verificable de requisitos, [API Security Top 10:2023](https://owasp.org/API-Security/editions/2023/en/0x11-t10/) para riesgos de API y [Top 10:2025](https://owasp.org/Top10/2025/) como referencia general. No afirmar cumplimiento de un nivel completo sin revisar sus requisitos aplicables y registrar evidencia.

| Área | Acción concreta en GEB | Prioridad / evidencia |
| --- | --- | --- |
| Acceso a objetos y funciones | Comprobar propietario de carritos, pedidos, pagos y PDFs en cada operación; separar acciones de usuario/admin. | Antes de integrar: usuario A frente a recursos de B. API1/API5 y A01. |
| Autenticación | Conservar revocación, expiración y algoritmo JWT; ampliar límites a registro y operaciones sensibles. | Antes de exponer demo: token vencido/revocado rechazado. API2 y A07. |
| Manipulación de propiedades | Listas de campos permitidos; calcular usuario, precios, moneda y estados en servidor. | Desde carrito: precio/estado/propietario falsificados rechazados. API3. |
| Consumo y abuso | Limitar ítems, cantidades, cuerpo, frecuencia de checkout, consultas externas y generación de PDF. | Por etapa: 413/429 y límites visibles sin trabajo externo ilimitado. API4/API6. |
| Inyección y XSS | Parámetros SQL, escape de salida, CSP y ausencia de HTML arbitrario en PDF. | Por etapa: entradas maliciosas se muestran como texto o se rechazan. A05. |
| Integración externa | Destinos fijos permitidos, timeout, validación de respuestas y firma; sin URLs elegidas por el cliente. | Antes de pagos: firma/importe/receptor/entorno alterados no confirman. API7/API10. |
| Configuración y secretos | Cabeceras comunes con configuración explícita, CSP compatible con Swagger, configuración privada y HTTPS para el recorrido público. | Antes de túnel: respuestas sin trazas y sin claves en cliente. API8 y A02/A04. |
| Dependencias | SDK oficial y PDFKit con versiones revisadas, lockfile y revisión de vulnerabilidades/licencias. | Antes de incorporar: registrar decisiones y correcciones aplicables. A03. |
| Integridad del negocio | Pedidos inmutables, reservas, idempotencia y transiciones verificadas. | Dos operaciones simultáneas y un webhook repetido no duplican compras/salidas. A06/A08. |
| Registro y fallos | Eventos con ID de solicitud/pedido, fallos de autorización/firma y transiciones; recuperación tras reinicios y rollback. | Evidencia de trazabilidad sin contraseñas, tarjetas ni tokens. A09/A10. |
| Inventario de API | Swagger y Postman actualizados con autenticación, límites, errores y entorno demo. | Cierre de cada etapa: ninguna ruta nueva queda sin documentar. API9. |

Las guías de [seguridad REST](https://cheatsheetseries.owasp.org/cheatsheets/REST_Security_Cheat_Sheet.html), [autorización de transacciones](https://cheatsheetseries.owasp.org/cheatsheets/Transaction_Authorization_Cheat_Sheet.html) y [registro seguro](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html) complementan esa matriz.

El token actual es accesible al JavaScript del navegador por su almacenamiento en sesión; no debe describirse como protegido frente a XSS. Para esta evolución se conserva el esquema Bearer compatible con Postman y se refuerzan escape/CSP. Una migración posterior a cookies HttpOnly/Secure requeriría diseñar también CSRF y SameSite; no agregar cookies y autenticación ambiente sin esos controles. No poner JWT en enlaces de descarga: solicitar el PDF con la autorización y descargar el blob.

El límite por IP y `trust proxy` deben revisarse con el túnel concreto; no habilitar confianza global en cabeceras enviadas por el cliente. Preparar un usuario de PostgreSQL con permisos de aplicación y distinguirlo del usuario que ejecuta migraciones. No aplicar HSTS indiscriminadamente al servidor HTTP local.

## Rutas implementadas y propuestas

Las seis rutas de carrito, las cuatro de creación/listado/detalle/cancelación de pedidos y las tres de checkout/conciliación/webhook de esta tabla están implementadas. También se agregaron `POST /api/carrito/cotizar` y `GET /api/entorno`, sumando **42 operaciones actuales** con las dos rutas PDF. Los pagos están habilitados únicamente en la demo aislada; el alcance de las comprobaciones se detalla en la guía de pagos. Las dos rutas PDF están implementadas, con propiedad, cuota y límites de generación.

| Método y ruta | Acceso / función |
| --- | --- |
| `GET /api/carrito` | Cuenta: carrito propio con importes actuales. |
| `POST /api/carrito/items` | Cuenta: agregar producto. |
| `PATCH /api/carrito/items/:productoId` | Cuenta: cambiar cantidad. |
| `DELETE /api/carrito/items/:productoId` | Cuenta: quitar producto. |
| `DELETE /api/carrito` | Cuenta: vaciar carrito propio. |
| `POST /api/carrito/importar` | Cuenta: sincronizar borrador visitante con límites. |
| `POST /api/pedidos` | Cuenta: revisar versión/precios y crear pedido/reserva de forma idempotente. |
| `GET /api/pedidos` | Cuenta: historial propio paginado. |
| `GET /api/pedidos/:id` | Cuenta: detalle/estado local propio. |
| `POST /api/pedidos/:id/cancelar` | Cuenta: cancelar si el estado lo permite. |
| `POST /api/pedidos/:id/checkout` | Cuenta: obtener/iniciar un checkout de prueba propio. |
| `POST /api/pedidos/:id/conciliar` | Cuenta: solicitar comprobación del estado, con límite estricto. |
| `POST /api/webhooks/mercadopago` | Firma del proveedor, no JWT de usuario. |
| `POST /api/configuraciones/pdf` | Cotización desde selección validada; público con límite de recursos. |
| `GET /api/pedidos/:id/pdf` | Cuenta: comprobante demo de su pedido. |

El contrato vigente contiene **42 operaciones** (método + ruta), sin contar recursos estáticos ni la página del gateway.

## Organización prevista del código

- `routesCarrito`, `routesPedidos`, `routesPagos` y sus controladores: recibir solicitudes, autenticar y devolver respuestas.
- `carritoService`, `pedidosService`, `pagosService`: reglas, estados, importes y coordinación transaccional.
- Repositorios PostgreSQL: consultas parametrizadas, propiedad, reservas e historial.
- Cliente de Mercado Pago: credenciales, llamadas y normalización de errores del proveedor, aisladas del dominio del pedido.
- Servicio/plantilla PDF: solo datos preparados por los servicios del proyecto, logo y fuentes propios.
- Módulos pequeños del frontend para carrito, pedidos y descarga; sin sumar un framework.

## Cierre y comprobaciones

Mantener el recorrido manual en **Postman y Swagger**, acorde con el curso y la decisión anterior de no añadir una suite de tests permanente. Registrar entradas, respuesta esperada y evidencia de los casos críticos. Las comprobaciones temporales y de concurrencia se hacen sobre la base demo.

La entrega completa debe demostrar: carrito invitado/cuenta; permisos entre dos usuarios; precios alterados; stock insuficiente y última unidad concurrente; doble clic/reintento; rechazo/pendiente/aprobación; webhook falso, duplicado y fuera de orden; caída y reinicio; aprobación posterior al vencimiento; PDF de varias páginas y pedido ajeno; navegación móvil sin desborde horizontal. Revisar dependencias y los recursos expuestos antes de abrir el túnel.

En cada etapa se actualizarán README, arquitectura, historial, OpenAPI y colección manual de Postman. La matriz OWASP tendrá estado, archivo responsable y evidencia; una tarea propuesta no se marcará como implementada.

## Costos y requisitos

- Herramientas locales y bibliotecas gratuitas; no contratar hosting, dominio ni suscripciones para este recorrido.
- Mercado Pago se utilizará con su entorno y datos de prueba. No activar producción ni efectuar cobros reales como parte de estas etapas.
- El túnel es temporal para probar HTTPS y notificaciones, no un despliegue de la tienda real.
- Antes de la etapa 3 harán falta una aplicación del usuario en Mercado Pago Developer, acceso a su entorno de prueba y su secreto de Webhooks configurado localmente. La entrada de credenciales se hará en el panel/archivo privado, no en el chat.

Las implementaciones de **etapa 0 + carrito** y **pedidos/reservas** están completas. Mercado Pago ya tiene una acreditación sandbox y confirmación de stock verificadas, con las limitaciones externas indicadas. El PDF profesional de la etapa 4 también está implementado y verificado. La revisión local OWASP y su recorrido manual Postman están documentados. Corresponde cerrar los escenarios externos de pago pendientes; los requisitos para una eventual publicación quedan separados del alcance local.
