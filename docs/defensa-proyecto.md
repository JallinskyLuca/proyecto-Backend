# GEB Hardware - Guía de defensa y estudio

Edición del 02/12/2026. Respuestas modelo para comprender y explicar el proyecto actual. Estudiar junto al manual completo y ejecutar las solicitudes en Postman. Una respuesta convincente conecta **problema, decisión, archivo y evidencia**, y también reconoce el límite de esa decisión.

## 1. Tu explicación inicial

«Desarrollé un proyecto educativo de backend para una tienda de informática y electrónica. Tiene catálogo, administración, inventario y un armador de PC con reglas propias. Agregamos cuentas, PCs guardadas, carrito, pedidos con reserva de stock y una compra sandbox de Mercado Pago. El servidor decide precios, permisos y confirmación; la interfaz facilita probarlo. Usé Node.js, Express y PostgreSQL, con un monolito por capas y Repository. Hay 42 endpoints documentados en Swagger y una colección manual de Postman. Todo se ejecuta con herramientas gratuitas y no cobra dinero real».

Adaptá el lenguaje a tu experiencia. Si te preguntan por asistencia de IA, explicá honestamente que la utilizaste para revisar, implementar o documentar y que podés seguir/verificar el código. No atribuyas a una librería una regla que escribió el proyecto ni afirmes pruebas que no se ejecutaron.

## 2. Preguntas sobre alcance y tecnologías

### 1. ¿Qué problema resuelve?

Permite consultar productos y administrarlos con permisos, mantener stock con historial y comprobar una selección de PC. Además demuestra un flujo de compra simulada coherente ante reintentos y notificaciones asíncronas. La utilidad del backend está en proteger reglas aunque el cliente intente alterarlas.

### 2. ¿Es una tienda real?

Es una demo educativa local. Mercado Pago opera con vendedor/datos sandbox; los PDF aclaran simulación. No tiene facturación fiscal, envíos ni operación comercial publicada. Poder aprobar un pago ficticio no habilita automáticamente una tienda de producción.

### 3. ¿Cuántas APIs y endpoints tiene?

Una API propia con 42 operaciones de método/ruta. Mercado Pago es un servicio externo consumido por esa API. Swagger, Postman, pgAdmin y los archivos estáticos no son nuevas APIs de negocio. GET y POST de la misma ruta cuentan por separado.

### 4. ¿Por qué Node.js?

Continúa JavaScript del curso y resulta adecuado para coordinar HTTP, consultas SQL y llamadas externas con I/O asíncrona. En este alcance simplifica usar el mismo lenguaje en front/backend. No afirmo que sea siempre mejor que Java, Python o PHP ni que async haga paralelo cualquier cálculo.

### 5. ¿Node y Express son lo mismo?

Node ejecuta JavaScript fuera del navegador y provee HTTP, archivos y procesos. Express es una dependencia que organiza rutas, middleware y respuestas sobre Node. package.json instala Express; server.js usa la app de Express para abrir el puerto.

### 6. ¿Por qué Express 5?

Permite ver con claridad rutas y middlewares sin imponer otro modelo de aplicación. Maneja rechazos de promesas retornadas por handlers async, facilitando un errorHandler central. No protege automáticamente reglas de stock, roles o pagos: esas son responsabilidad de nuestros módulos.

### 7. ¿Por qué PostgreSQL y no solo JSON?

Inventario, pedidos y reservas necesitan actualizar varias relaciones con integridad y concurrencia. PostgreSQL ofrece transacciones, restricciones y bloqueo de filas. JSON sirve para el recorrido inicial del curso, pero no es equivalente cuando varias solicitudes compiten por la última unidad.

### 8. ¿Por qué no MongoDB?

Las relaciones y consistencia de pedidos/stock encajan bien en SQL. No significa que MongoDB sea incapaz de transaccionar: elegimos PostgreSQL para mantener explícitas FK, checks y bloqueos en este problema. JSONB cubre datos flexibles de fichas/snapshots sin abandonar las relaciones.

### 9. ¿Por qué no usaste un ORM?

Con pg se aprende y revisa la consulta exacta, sus parámetros, bloqueos y transacciones. Un ORM puede ser útil en otro contexto, pero también requeriría entender el SQL que ejecuta. El repositorio encapsula la persistencia para no dispersarla en controladores.

### 10. ¿Por qué frontend sin React?

El objetivo inicial era probar un backend del curso. HTML/CSS/JS y Fetch cubren estas pantallas y Express las entrega sin otro build ni servidor. Separé módulos de UI para evitar un archivo único inmanejable; cambiar a React no reemplazaría las reglas del backend.

### 11. ¿Qué significa que todo sea gratis?

No se contrataron hosting, dominio ni suscripciones; las herramientas se ejecutan localmente y los pagos son de prueba. No implica que vender en producción con un procesador de pagos sea gratis ni que un túnel temporal tenga disponibilidad garantizada.

### 12. ¿Para qué package.json y package-lock.json?

El primero define scripts, formato de módulos y dependencias admitidas. El segundo fija el árbol exacto instalado para reproducirlo con npm ci. node_modules no se sube porque se reconstruye; eliminar el lockfile perdería esa referencia precisa.

## 3. Arquitectura y recorrido de archivos

### 13. ¿Por qué un monolito por capas?

El alcance y equipo actuales se resuelven con una aplicación, sin coordinar transacciones distribuidas. Las capas separan HTTP, negocio y datos y permiten ubicar cambios. Más carpetas no garantizan buena arquitectura: la dependencia debe respetar su responsabilidad.

### 14. ¿El gateway es un microservicio?

Es un proceso mínimo de exposición para Webhooks/retorno. Comparte la base demo y no implementa otro dominio de negocio. Lo separamos para que el túnel no publique administración, catálogo ni autenticación completos.

### 15. ¿Cuál es el patrón de diseño principal?

Repository: el servicio usa un contrato de datos y el selector elige SQL o JSON para los módulos que lo admiten. Aísla consultas de reglas y del transporte HTTP. No digo que cada módulo tenga dos adaptadores: pedidos/pagos necesitan PostgreSQL.

### 16. ¿Es MVC, DDD o arquitectura hexagonal?

Hay controladores y separación de responsabilidades, pero no presento etiquetas más estrictas que lo implementado. Es un monolito por capas con repositorios e integración externa aislada. Ser preciso es preferible a mencionar un patrón cuyo contrato no pueda mostrar en código.

### 17. ¿Qué diferencia hay entre app.js y server.js?

app.js compone Express y exporta la aplicación. server.js verifica almacenamiento, abre el puerto y arranca tareas de vencimiento/pagos. Separarlos permite importar la app sin iniciar automáticamente el servidor o los workers durante una comprobación temporal.

### 18. ¿Qué hace un middleware?

Interviene en el recorrido antes o después de otro handler: cabeceras, formato, token, rol, cuotas o errores. Su orden importa. Por ejemplo, autenticar antes de comprobar admin y descartar cabeceras reenviadas antes del limitador del gateway.

### 19. ¿Controlador y servicio son iguales?

El controlador entiende req/res y el código HTTP; el servicio entiende el caso de uso. Un controlador de PDF devuelve el buffer; pdfService decide si un pedido puede emitirlo. Así una regla no depende de un botón o de Express para ser aplicada.

### 20. ¿Dónde mirarías si falla una búsqueda?

Primero entrada/respuesta de GET productos. Después consultaCatalogo, productosService y repositorio SQL/JSON. Si la API responde bien pero la pantalla no, reviso app.js/ui.js del frontend. No empiezo cambiando SQL si el problema es una solicitud que nunca salió.

### 21. ¿Cómo se conectan los módulos JS?

Con import/export de ES Modules y rutas relativas. El servidor carga módulos al arrancar; los handlers se ejecutan cuando llega la solicitud. El navegador carga sus propios módulos desde index.html; los módulos del backend no se ejecutan dentro del celular.

### 22. ¿Qué significa async/await?

Permite esperar una promesa sin escribir toda la coordinación con callbacks. Durante I/O el proceso puede atender otras tareas, pero un cálculo síncrono pesado sigue ocupando el hilo JS. Un await a SQL no hace que dos consultas pertenezcan a la misma transacción: se necesita el mismo cliente.

### 23. ¿Por qué un error handler central?

Mantiene un formato JSON coherente y evita enviar trazas o datos internos. ApiError representa fallos previstos; otros errores reciben una respuesta genérica. El worker también captura fallos, pero está fuera del ciclo req/res y necesita su propio manejo.

## 4. HTTP, autenticación y autorización

### 24. ¿Qué es REST en este proyecto?

La API expone recursos con HTTP y JSON: GET consulta, POST crea/ejecuta acciones, PUT/PATCH actualizan y DELETE elimina/desactiva según el recurso. No afirmo que cada decisión sea REST puro: hay acciones explícitas como cancelar o conciliar cuyo propósito está documentado.

### 25. ¿PUT y PATCH hacen lo mismo?

En productos PUT actualiza los campos principales exigidos por su contrato y PATCH admite cambios parciales. Hay que explicar el comportamiento real de esta API, no prometer un reemplazo absoluto de todos los campos si el código preserva otros metadatos.

### 26. ¿Por qué DELETE no borra el producto?

Implementa baja lógica para ocultarlo y conservar movimientos, referencias e historial. El SKU sigue ocupado. En cambio eliminar una PC privada sí retira esa configuración; el mismo verbo puede tener efectos de dominio documentados diferentes.

### 27. ¿Cuál es la diferencia entre 401 y 403?

401 significa que falta una autenticación válida, por token ausente, vencido, alterado o sesión revocada. 403 indica permiso u origen insuficiente. Una cuenta común autenticada intentando administrar recibe 403; un objeto privado ajeno suele responder 404 para no revelar su existencia.

### 28. ¿Por qué una PC incompatible devuelve 200?

La solicitud de diagnóstico fue válida y el backend pudo calcular su resultado. compatible:false y los conflictos forman parte de la respuesta. Un ID mal formado o campo desconocido es otra situación y devuelve 400; stock/estado concurrente puede dar 409.

### 29. ¿Cómo se guardan las contraseñas?

Se guarda bcrypt con salt/costo, no el texto original. En login se compara la entrada con ese hash. SHA-256 de jti cumple otro propósito y no se usa como sustituto barato de bcrypt para contraseñas.

### 30. ¿El JWT cifra el email?

No. El contenido puede decodificarse; la firma verifica integridad/autenticidad para quien conoce el secreto. El token es una credencial Bearer: quien lo posee podría usarlo mientras sea válido. Por eso no debe ir en URLs, capturas o documentos.

### 31. ¿Por qué una tabla de sesiones si ya hay JWT?

La firma/expiración no permiten invalidar inmediatamente un token emitido. La sesión persistida agrega revocación por logout o cambio de contraseña. Esta elección pierde parte del carácter stateless, a cambio de un control que el proyecto necesita.

### 32. ¿Por qué no confiar en rol dentro del JWT?

Podría quedar viejo después de degradar a un administrador. El middleware consulta usuario/rol actuales y la sesión en cada solicitud. Aunque un token incluya un claim admin, no reemplaza el permiso actual de la base.

### 33. ¿Ocultar el panel admin alcanza?

No: cualquiera puede usar Postman o escribir una solicitud. Las rutas protegidas vuelven a autenticar y autorizar. La UI mejora experiencia, pero no es una frontera de seguridad.

### 34. ¿Dónde se guarda el token del navegador?

En sessionStorage, para la sesión del tab/origen. Sigue accesible al JavaScript del sitio; no lo describo como inmune a XSS. Una alternativa HttpOnly necesitaría diseñar cookies, SameSite, Secure y CSRF, no solamente cambiar una línea.

### 35. ¿Cómo evitás SQL injection?

Los valores van como parámetros $1, $2, etc. El orden/identificadores se eligen de una lista fija porque un placeholder no representa libremente un nombre de columna. Validación de entrada complementa parametrización; no es su reemplazo.

### 36. ¿Cómo tratás XSS?

Los textos se escapan antes de entrar en templates HTML y se aplican CSP y recursos permitidos. Los mensajes no se insertan como HTML arbitrario. Eso reduce superficie, sin afirmar que se hizo un pentest exhaustivo de toda ruta y navegador.

### 37. ¿Qué aportan Origin y Host?

Reducen solicitudes del navegador desde otros sitios y el acceso por un hostname arbitrario que apunte a loopback. No son identidad: un cliente HTTP puede falsificarlos. Bearer, roles y HMAC siguen siendo necesarios.

### 38. ¿Qué significa cumplir OWASP?

OWASP aporta requisitos/riesgos para revisar. Aquí hay una matriz, correcciones y evidencia específica, no certificación de todo ASVS. Puedo mostrar qué control se probó y qué limitación permanece, por ejemplo cuotas en memoria o Bearer accesible a JS.

## 5. SQL, concurrencia y reglas de negocio

### 39. ¿Qué aporta una FK?

Impide una referencia inválida, por ejemplo una línea de pedido a un producto inexistente. Las acciones ON DELETE definen qué se conserva o elimina. No sustituyen reglas como «solo el propietario puede ver este pedido»; eso se valida también en aplicación.

### 40. ¿Para qué UNIQUE y CHECK?

UNIQUE protege SKU/email, claves idempotentes y combinaciones de movimientos. CHECK limita cantidades/estados/saldos. Sirven como última defensa incluso ante un bug del servicio. Un error de restricción se traduce a un conflicto legible cuando está previsto.

### 41. ¿Por qué JSONB en una base SQL?

Las fichas y cotizaciones tienen campos variables y snapshots naturales de documento. Usuarios, productos, pedidos y cantidades conservan relaciones/restricciones. Usar JSONB no hace desaparecer la necesidad de diseñar esquema y consultas.

### 42. ¿Qué es una transacción?

Agrupa cambios que deben confirmarse juntos o revertirse juntos. Al crear pedido, snapshot, reserva y vaciado de carrito no deberían quedar a medias. BEGIN/COMMIT/ROLLBACK deben ejecutarse en el mismo cliente del pool.

### 43. ¿Cómo evitás vender dos veces la última unidad?

Se bloquean filas de producto con FOR UPDATE y se vuelve a consultar disponibilidad tras adquirir el bloqueo. Las operaciones respetan reservas vigentes. Una segunda solicitud puede esperar y luego recibir 409. Un botón deshabilitado en la UI no resuelve esa concurrencia.

### 44. ¿Por qué bloquear en orden de IDs?

Reduce ciclos donde una transacción toma A y espera B mientras otra tiene B y espera A. No promete ausencia de todos los deadlocks; se mantienen transacciones cortas y manejo de conflictos. Es una decisión concreta que puede verse en los repositorios.

### 45. ¿Reservar es descontar stock?

No. Se conserva stock físico y se calcula disponible restando reservas activas no vencidas. Cancelar/vencer libera disponibilidad. La salida física ocurre al aprobar de forma verificada; no al agregar al carrito ni al abrir el checkout.

### 46. ¿Qué pasa si cierro el navegador con una reserva?

El vencimiento usa fecha SQL y un proceso recuperable al arrancar/cada treinta segundos. No depende del contador del navegador. La reserva puede vencer aunque el pago remoto continúe en procesamiento; son estados distintos.

### 47. ¿Por qué guardar nombre/SKU/precio en pedido_items?

Es una copia histórica de lo aceptado. Si el catálogo cambia, el pedido y su comprobante no deberían cambiar de precio. Las referencias al producto permiten integridad, pero no se usa su nombre/precio actual para reescribir el pasado.

### 48. ¿Por qué BigInt en centavos?

Evita sumas decimales aproximadas como las de punto flotante. Se opera con enteros y se formatea una cadena con dos decimales. JSON no admite BigInt directamente; por eso devolvemos texto para esos importes y no un objeto BigInt.

### 49. ¿Qué diferencia versión, revisión y clave idempotente?

Versión detecta que cambió el carrito. Revisión HMAC protege la selección/precios cotizados. Clave UUID identifica una confirmación para que un reintento devuelva el mismo pedido. JWT autentica al usuario y la firma MP autentica notificaciones: no son intercambiables.

### 50. ¿Idempotencia significa que nunca se repite una solicitud?

Significa que repetir la misma operación identificada no repite su efecto. La solicitud puede llegar varias veces por red/doble click. La clave, hash, bloqueo y UNIQUE permiten encontrar la operación previa y detectar reutilización con contenido diferente.

### 51. ¿Qué pasa si cambia el precio antes de confirmar?

La revisión enviada deja de coincidir con los precios reconsultados bajo bloqueo; se devuelve 409 y se exige revisar de nuevo. No se cobra silenciosamente un total distinto. El cliente no elige qué precio histórico desea que el servidor acepte.

### 52. ¿Qué diferencia un pool de una conexión?

El pool administra conexiones reutilizables. Un cliente tomado del pool mantiene una sesión SQL específica y debe liberarse en finally. Una transacción usa ese mismo cliente; mezclar pool.query puede ejecutar sentencias en otras conexiones.

### 53. ¿Por qué se aplican migraciones en vez de editar tablas a mano?

Permiten reproducir evolución del esquema y saber qué versión está aplicada. El checksum detecta modificaciones a historia ya ejecutada y el bloqueo evita dos migraciones simultáneas. Un cambio nuevo se agrega con otro archivo; no se edita una aplicada para ocultar diferencias.

## 6. Armador, compra y PDF

### 54. ¿El armador es frontend o backend?

La guía de pasos y tarjetas es frontend. Las reglas, precio y diagnóstico se ejecutan en configuracionesService/compatibilidadPc y se consumen como API. Puedo demostrarlo enviando la misma selección desde Postman sin abrir la web.

### 55. ¿Qué API externa valida la PC?

Ninguna en tiempo real: usamos fichas y reglas propias. La importación de datos de Compra Gamer es otra herramienta y no garantiza completitud técnica. Un dato ausente se informa como pendiente, sin inventar compatibilidad.

### 56. ¿Cómo funciona DDR4/DDR5?

La UI filtra plataforma y la API valida la selección. Se comparan fichas de motherboard/RAM y plataforma compatible con CPU/socket. No basta que dos productos digan «memoria» ni elegir DDR5 solo como etiqueta visual.

### 57. ¿Cómo funciona el cooler incluido?

Depende de la ficha de esa presentación del CPU, porque BOX/TRAY pueden diferir. Si está confirmado se muestra una línea incluida a cero y se comprueba su montaje con los datos disponibles. No se agrega otra unidad al inventario ni otro cargo.

### 58. ¿Qué significa compatible:null?

Faltan datos o piezas para resolver dentro del alcance elegido. Es distinto de una incompatibilidad conocida. El sistema conserva errores, pendientes y advertencias separados; el stock se informa por disponible y no convierte una PC incompatible en compatible.

### 59. ¿Guardar una PC fija su precio?

Guarda una referencia histórica y una selección recuperable. Al abrir se calcula precio actual y se informa cambio. No reserva stock ni promete una oferta futura. Comparar/duplicar en la UI reutiliza estas operaciones.

### 60. ¿Por qué Checkout Pro alojado?

Permite que Mercado Pago gestione formulario de tarjeta y experiencia de pago. GEB recibe el resultado verificado, no los datos sensibles de tarjeta. Es apropiado para practicar integración sin construir otro formulario financiero completo.

### 61. ¿Por qué no hace falta Public Key?

Este flujo crea la order desde el backend y redirige al checkout_url alojado. No inicializa MercadoPago.js o Bricks en nuestro frontend. La Public Key sería relevante para otros modelos de integración; no se agrega si el flujo actual no la usa.

### 62. ¿Por qué Orders en vez de Preferences?

El panel advirtió la discontinuación de Preferences al configurar esta integración. Se migró a Orders con el SDK y una migración nueva que conserva historial. La justificación es esa compatibilidad observada, no afirmar que ambas APIs tengan el mismo contrato.

### 63. ¿Por qué un Webhook si ya hay retorno de éxito?

El retorno puede ser editado y el usuario puede cerrar la pantalla. El Webhook permite recepción servidor a servidor. Aun firmado, lo tratamos como aviso: consultamos la order real y sus importes antes de modificar inventario.

### 64. ¿Cómo funciona la firma HMAC?

Autentica el manifiesto de ID, request ID y timestamp con un secreto compartido. No cifra el cuerpo ni reemplaza validar el recurso financiero. El ID alfanumérico se normaliza a minúsculas para la firma; internamente guardamos el ID canónico en mayúsculas.

### 65. ¿Por qué persistir y responder antes de procesar?

Para confirmar recepción durable rápido sin mantener la conexión del proveedor durante SQL y consultas externas. La cola permite recuperar/reintentar. No se responde 200 si no pudo guardarse, porque se perdería la garantía de recepción.

### 66. ¿Qué son lease y SKIP LOCKED?

Lease identifica quién tomó un trabajo y evita que una ejecución vieja complete otra posesión. SKIP LOCKED permite tomar trabajos disponibles sin esperar uno ocupado. No es adecuado para una lectura general de catálogo coherente; aquí sirve para reclamar trabajos de cola.

### 67. ¿Cómo evitás descontar dos veces por Webhook repetido?

Se deduplica recepción, se ordenan actualizaciones y se bloquea el pedido al guardar pago. UNIQUE de movimiento por pedido/producto impide duplicar la salida. Tener solo un if en el frontend o confiar en que MP avise una vez no sería suficiente.

### 68. ¿Qué pasa si MP aprobó pero se perdió la respuesta?

La creación remota queda desconocida y se concilia por referencia antes de otro POST. La aprobación puede llegar después por Webhook. El pedido y su referencia permiten recuperar; no se crea un segundo intento a ciegas.

### 69. ¿Qué pasa si aprueba cuando la reserva venció?

Se conserva el pago verificado y el pedido va a revisión. No se descuenta stock ya liberado ni se promete entrega automática. Resolverlo comercialmente exigiría un flujo humano/reembolso fuera del alcance de la simulación.

### 70. ¿Qué probaste realmente en MP?

El pedido 46 quedó acreditado, con Webhook auténtico 200, confirmación automática y una salida de una unidad. El 45 mostró procesamiento y vencimiento local sin salida. Los errores reproducidos con SDK interceptado se documentan separados; un evento con título failed no prueba rechazo si Orders sigue en proceso.

### 71. ¿Por qué el PDF usa datos del servidor?

Si aceptara nombre/precio/total desde la pantalla, un cliente podría fabricar una cotización oficial inconsistente. La cotización reconsulta datos actuales y el comprobante toma la copia histórica de un pedido propio confirmado. Descargar no cambia el estado de compra.

### 72. ¿La cotización y el comprobante son facturas?

No. Se aclara que son documentos orientativos/de compra educativa. Facturación fiscal tiene requisitos y operación no implementados. Un diseño profesional y un logo no convierten el documento en factura legal.

### 73. ¿Qué pruebas quedaron en el repositorio?

Postman conserva solicitudes manuales y la documentación registra evidencia. A pedido del propietario se retiraron suite automática y CI, porque no eran parte de lo visto en el curso. Se hicieron comprobaciones temporales y se retiraron sus scripts/datos; no es correcto decir que nunca se verificó nada.

### 74. ¿Qué mejorarías después?

Primero operación y requisitos reales: recuperación de cuenta, observabilidad/retención, usuario SQL de aplicación en la instalación principal, infraestructura y límites compartidos si hay varias instancias. Un framework nuevo no reemplaza esas garantías. Las funciones comerciales se agregarían con reglas y alcance acordados.

## 7. Ejercicios de rastreo con el código abierto

### A. Seguí una búsqueda

Ubicá el input en index.html, el listener en app.js, solicitar en api.js, el montaje /api/productos en src/app.js, la ruta GET, el controlador, validarConsultaCatalogo y listarProductos. Mostrá la consulta parametrizada del repositorio y la paginación del DTO. Cambiá una query inválida en Postman y explicá por qué responde 400.

### B. Seguí un login y un logout

Mostrá validarCredenciales, bcrypt.compare, jwt.sign, hashSesion y creación de sesión. Después seguí verificarToken y revocarSesion. Probá me, logout y me con el mismo token: la última respuesta debe ser 401. Explicá por qué un token correctamente firmado ya no alcanza.

### C. Demostrá permisos sin depender de la UI

Con usuario común intentá POST productos o movimientos: 403. Sin token: 401. Para pedido/PC de otra cuenta: 404. Explicá el orden de middleware y la condición usuario_id en SQL. No muestres credenciales reales en la pantalla compartida.

### D. Seguí el cooler incluido

Elegí una ficha que lo confirme. Ubicá datos del procesador, comparación de refrigeración, línea incluida a cero en cotización y exclusión de ese cargo al agregar piezas al carrito. Cambiá a TRAY y explicá por qué no se presupone otro cooler gratuito.

### E. Dibujá una confirmación concurrente

Dos clientes intentan la última unidad. Dibujá producto bloqueado, reserva del primero y consulta posterior del segundo. Mostrá FOR UPDATE/ORDER BY y disponibleSql. Diferenciá versión de carrito de bloqueo de producto: protegen conflictos diferentes.

### F. Seguí la aprobación sin usar status de la URL

Ubicá validarWebhook, registrarEvento, procesarEventos, obtenerOrden, validarOrden/acreditación y guardarPago. Mostrá cómo la transacción consume reserva, genera movimiento y confirma. Identificá qué ocurre si vuelve el mismo evento o llega una fecha anterior.

### G. Seguí el comprobante

GET pedidos/id/pdf pasa por sesión, propietario y estado aprobado. pdfService comprueba subtotales/total, documento.js dibuja y el controlador devuelve application/pdf/no-store/attachment. La UI recibe blob con Bearer y descarga; el JWT no está en la URL. Verificá que descargar no crea otra salida.

## 8. Glosario para responder con precisión

| Término | Significado dentro del proyecto |
| --- | --- |
| API | Contrato HTTP que expone capacidades del backend |
| Endpoint | Una combinación de método y ruta |
| DTO | Forma pública del dato que sale/entra entre capas, distinta de una fila interna |
| Middleware | Función que intercepta el recorrido de Express |
| Promise | Resultado asíncrono pendiente de resolución/rechazo |
| Pool | Administrador de conexiones SQL reutilizables |
| Transacción | Unidad de cambios que confirma o revierte en conjunto |
| Bloqueo | Coordinación entre operaciones sobre filas compartidas |
| Idempotencia | Repetir la misma operación no repite su efecto |
| Snapshot | Copia coherente/histórica de datos de un momento |
| FK / UNIQUE / CHECK | Restricciones de relación, unicidad y validez |
| Hash | Resumen de una vía; no es cifrado reversible |
| Salt | Valor que ayuda a que hashes de contraseñas iguales no sean iguales |
| HMAC | Autenticación de mensaje con secreto compartido |
| JWT / Bearer | Token firmado / forma de presentar posesión de la credencial |
| Jti | Identificador de sesión/token usado para revocación |
| Webhook | Aviso HTTP servidor a servidor sobre un evento |
| Conciliación | Consulta al proveedor para conocer un resultado, sin inventarlo |
| Lease | Identificador temporal de posesión de un trabajo |
| Retry / backoff | Reintento con demora controlada |
| Sandbox | Ambiente y datos de prueba sin cobros reales |
| CSP / XSS | Política de recursos del navegador / inyección ejecutable de script |
| SQL injection | Entrada que intenta convertirse en código SQL |
| Rate limit | Cuota de solicitudes en una ventana |
| Cache no-store | Instrucción HTTP de no almacenar/reutilizar la respuesta |
| Migración | Evolución versionada del esquema |
| Semilla | Datos iniciales repetibles para demostrar |
| Baja lógica | Ocultar sin borrar referencias/historial |
| Repository | Frontera que encapsula el acceso a datos |

## 9. Plan de estudio y simulacro

En la primera pasada explicá alcance/capas y seguí GET catálogo. En la segunda, login/roles y una escritura de inventario. En la tercera, armador/carrito/reserva y centavos. En la cuarta, Webhooks/fallos/PDF y decisiones alternativas. Repetí los ejercicios sin leer la respuesta modelo.

Simulacro: presentá en diez minutos, recibí tres preguntas de decisión y dos de fallo. Para cada una respondé en cuatro pasos: qué problema hay, qué mecanismo lo protege, dónde está implementado y qué evidencia/límite tiene. Si te trabás, abrí el archivo responsable y seguí el flujo; no inventes una garantía.

Antes de exponer comprobá servicios y puertos, cuentas de prueba, Swagger/Postman y PDF. Prepará un SKU nuevo para evitar duplicados y una evidencia de pago ya acreditado si el sandbox tarda. No repitas compras para que la pantalla se vea «más rápida». El estado de un proveedor externo no depende del tiempo de tu exposición.
