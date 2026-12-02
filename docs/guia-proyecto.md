# GEB Hardware - Manual completo del proyecto

Edición integral del **02/12/2026**, basada en el código actual y OpenAPI 1.7.0. Incluye **42 operaciones HTTP**, decisiones técnicas, recorridos, inventario de archivos y límites. Reemplaza la edición base del 26/11. Este PDF técnico es independiente de los PDF comerciales simulados que genera la aplicación.

## 1. Problema, alcance y vocabulario

GEB Hardware permite consultar y administrar productos de informática/electrónica, configurar PCs y recorrer una compra simulada. Tiene una API REST, frontend de JavaScript, PostgreSQL y almacenamiento JSON alternativo para parte del recorrido del curso. Las herramientas son gratuitas y locales; no se realizan cobros ni envíos reales.

El catálogo público busca, filtra, ordena y pagina. La administración crea/edita productos, categorías y movimientos de inventario. Una cuenta común puede guardar PCs, administrar su carrito y consultar sus propios pedidos demo. El armador revisa ocho tipos de componentes, DDR4/DDR5 y cooler incluido según la presentación del CPU. Una compra aprobada de prueba puede generar una única salida de stock y un comprobante privado.

Hay **una API propia de GEB con 42 endpoints**, no 42 APIs independientes. Endpoint significa método + ruta: GET y POST sobre la misma URL son operaciones distintas. Mercado Pago es una API externa; Swagger documenta la propia y Postman es un cliente HTTP. pgAdmin administra PostgreSQL, pero no es el motor SQL. El importador de Compra Gamer prepara datos; no es una API externa que decida la compatibilidad en tiempo real.

Las semillas completas contienen 41 productos y 19 fichas de demostración. Son ilustrativas y cargan stock cero en la base principal; la primera preparación demo agrega diez unidades ficticias por producto. Un catálogo importado puede tener otra cantidad. Los huecos entre IDs son normales: las secuencias no garantizan números consecutivos después de rollback o borrado.

El alcance no incluye facturación fiscal, envíos, reembolsos automáticos, cupones ni recuperación de contraseña por email. El armador no certifica BIOS, QVL, cableado exacto, consumo medido o montaje profesional. El proyecto no se presenta como una tienda publicada lista para vender.

## 2. Tecnologías y decisiones

| Tecnología | Uso y justificación |
| --- | --- |
| JavaScript / ES Modules | Continúa el lenguaje del curso y permite seguir front/backend. `type: module` habilita import/export; no hay compilación TypeScript |
| Node.js 24.x | HTTP, tareas periódicas y comandos. I/O asíncrona y carga .env/watch nativos. async no vuelve paralelo el trabajo de CPU |
| Express 5 | Rutas, middleware, JSON, estáticos y errores. Los rechazos de promesas retornadas por handlers llegan al error handler |
| PostgreSQL | FK, UNIQUE, CHECK, transacciones, bloqueo de filas y cola durable. Se necesita un servicio SQL instalado |
| pg | Pool y consultas parametrizadas explícitas, sin ORM. Permite aprender exactamente dónde se ejecuta SQL |
| bcryptjs | Hash de contraseña con salt y costo 10; se compara, no se descifra. Límite de 72 bytes UTF-8 |
| jsonwebtoken | JWT HS256 por una hora. Bearer es compatible con web/Postman/Swagger; la sesión persistida agrega revocación |
| express-rate-limit | Cuotas para reducir abuso. Almacenamiento en memoria, válido para una instancia local |
| mercadopago 3.6.2 | SDK oficial para Orders, vendedor, búsqueda y HMAC. Aislado de reglas locales y con timeout de cinco segundos |
| PDFKit 0.21.0 | PDF de aplicación con plantilla propia, recursos locales y sin un servicio pago |
| Swagger / OpenAPI 3.0.3 | Contrato legible y explorador. Describe la API, no implementa el negocio |
| Postman | Colección manual de 42 solicitudes. No se conserva suite automática ni CI, por el alcance pedido para el curso |
| HTML / CSS / Fetch | Interfaz responsive sin framework, bundler ni servidor frontend separado |
| Quick Tunnel de Cloudflare | HTTPS temporal hacia gateway 3013 para Webhooks, sin dominio contratado |

package.json expresa dependencias/rangos; package-lock.json fija el árbol que reproduce npm ci. `private: true` evita publicar accidentalmente el paquete en npm. Python/ReportLab se usan para preparar este manual, no son dependencias de ejecución del backend. Los PDF que descarga el usuario se generan con Node/PDFKit.

No se incorporaron microservicios, un ORM ni React porque este alcance se resuelve con capas claras y SQL explícito. Cambiar de tecnología debería responder a un problema medible, no solamente sumar nombres para la presentación. Los costos de una eventual tienda real y sus proveedores son un alcance distinto de esta demo gratuita.

## 3. Arquitectura: quién llama a quién

Es un **monolito organizado por capas**. El servidor principal entrega API, catálogo y Swagger. El gateway es un proceso mínimo adicional de exposición que comparte la base demo; no tiene un dominio de negocio ni otra base como un microservicio independiente.

```text
Navegador / Postman / Swagger
 -> rutas + middleware -> controlador -> servicio + validadores
 -> repositorio -> PostgreSQL o JSON

Mercado Pago -> túnel -> gateway -> firma -> cola PostgreSQL
Servidor principal -> worker -> Orders -> confirmación transaccional
```

| Pieza | Responsabilidad |
| --- | --- |
| Ruta | Método/URL, handler y orden de protecciones |
| Middleware | Cabeceras, formato, sesión, rol y cuotas |
| Controlador | Adaptar req/res, leer entrada y construir respuesta/código |
| Servicio | Aplicar casos de uso y coordinar reglas/repositorios, sin req/res |
| Validador | Formas, campos permitidos, tipos y límites |
| Repositorio | SQL/archivos, mapeo y transacciones |
| Integración | Contrato externo, destinos y respuestas del proveedor |
| Frontend | Recoger intención y representar el resultado; no autorizar ni decidir precios |

El patrón principal es **Repository**: servicios de catálogo/auth acceden a contratos y un selector elige PostgreSQL o JSON. No todo tiene dos adaptadores: carrito privado, pedidos y pagos requieren SQL. armadosRepository tiene sus ramas SQL/JSON en un módulo. No se afirma MVC completo, DDD, CQRS o arquitectura hexagonal formal.

Importar un módulo resuelve dependencias y prepara funciones/configuración; no ejecuta todos sus endpoints. Los módulos se evalúan una vez por proceso. Cambiar STORAGE_DRIVER o secretos requiere reinicio. En el navegador app.js inicia módulos; un click dispara Fetch. Las carpetas no son procesos separados.

## 4. Arranque, archivos privados y comandos

`npm start` ejecuta `node --env-file=.env src/server.js`. Node carga configuración; los módulos la validan; server.js comprueba tablas, escucha en 127.0.0.1 e inicia vencimientos/pagos habilitados. app.js compone Express sin abrir el puerto. Esto permite reutilizar la app en comprobaciones temporales.

| Configuración | Significado |
| --- | --- |
| .env | Instalación principal privada, fuera de Git |
| .env.demo | Demo privada generada; credenciales MP solo en servidor |
| .env*.example | Plantillas públicas sin claves |
| PORT | Puerto HTTP: principal 3000, demo 3012; gateway fijo 3013 |
| PGHOST/PGPORT/PGDATABASE/PGUSER/PGPASSWORD | Conexión SQL, independiente del puerto HTTP; ejemplo local 5433 |
| STORAGE_DRIVER | json o postgres; no sincroniza ambos |
| APP_MODE | local o demo; compras reales nunca se habilitan |
| JWT_SECRET | Clave aleatoria de al menos 32 bytes; distinta de contraseña SQL |
| RESERVA_MINUTOS | Entre 1 y 60; demo usa 15 |
| MP_* | Credencial de prueba, vendedor, firma y origen HTTPS permitido |
| JSON_DATA_DIR | Directorio privado alternativo para JSON |
| PG_BIN_DIR | Ubicación opcional de pg_dump/pg_restore |

Copiar un ejemplo solo si no existe el archivo privado. Si una contraseña contiene #, escribirla entre comillas. No mostrar el .env, JWT, hashes ni backups en una exposición.

```powershell
npm ci
# Completar .env local, sin sobrescribir uno existente.
npm run db:create
npm run db:migrate
npm run db:check
npm run db:seed
npm run db:seed:armador
npm start
```

Para la demo: `npm run demo:prepare`, `npm run demo:start` y, en otra terminal, `npm run demo:gateway`. La preparación no copia cuentas ni sesiones del principal. El túnel apunta únicamente a 3013; catálogo, autenticación, Swagger y archivos privados quedan fuera de su superficie. La aplicación principal y el gateway no se publican juntos por comodidad.

Para administrador, registrarse y usar `npm run user:role -- --email tu-correo@example.com --rol admin`. El registro público siempre crea usuario. `npm run dev` reinicia por cambios de código, pero cambios de entorno requieren reinicio del proceso.

## 5. Recorrido de una solicitud y errores

Ejemplo de catálogo: app.js del navegador lee filtros; api.js envía GET; app.js del servidor monta routesProductos; auth opcional verifica token si corresponde; productosController lee query; productosService valida y autoriza; el repositorio filtra/pagina con SQL parametrizado; ui.js crea tarjetas con texto escapado. No se descarga todo para filtrar únicamente en el celular.

Una escritura administrativa agrega verificarToken y soloAdmin antes del controlador. La UI puede ocultar botones, pero la API sigue comprobando permisos. DELETE de productos es baja lógica: conserva SKU e historial. Una PC guardada usa eliminación real de su configuración propia, no baja de producto.

| Código | Interpretación en GEB |
| --- | --- |
| 200 / 201 | Solicitud atendida / recurso creado; 200 no significa PC compatible |
| 400 | Entrada inválida, campo desconocido, ID/query incorrecto |
| 401 / 403 | Falta autenticación válida / permiso, Host u origen insuficiente |
| 404 | Recurso inexistente, inactivo no visible o ajeno |
| 409 | Conflicto de estado, versión, stock, precios o clave |
| 413 / 415 | Tamaño excesivo / formato o codificación no admitidos |
| 429 | Cuota agotada; respetar Retry-After |
| 500 / 503 | Fallo interno / función deshabilitada o proveedor no disponible |

ApiError expresa errores esperados; errorHandler evita trazas/secretos en respuesta. Express 5 cubre promesas retornadas/esperadas por los handlers, no tareas lanzadas sin await/catch. Los workers capturan errores de su propio ciclo.

## 6. Base de datos, stock y dinero

| Tabla | Responsabilidad |
| --- | --- |
| productos / categorias | Catálogo, SKU, precio, activo, stock, origen y relación de categoría |
| usuarios / sesiones | Hash bcrypt, rol; hash de jti, vencimiento y revocación |
| movimientos_stock | Actor, motivo, saldos y vínculo opcional con pedido |
| componentes_pc | Una ficha por producto, campos tipados y datos ampliados |
| configuraciones_guardadas | Propietario, selección y cotización histórica de referencia |
| carritos / carrito_items | Un carrito por cuenta, versión y cantidades por producto |
| pedidos / pedido_items | Propietario, idempotencia, vigencia y copia histórica de líneas |
| reservas_stock | Cantidad y vigencia por línea pedido/producto |
| checkouts / pagos | Intento remoto único; recurso consultado y resultado verificado |
| webhook_eventos | Cola durable, deduplicación, lease y reintentos |
| catalogos_anteriores | Archivo de catálogos, fichas y movimientos antes de una sustitución controlada |
| schema_migrations | Nombre, SHA-256 y momento de cada migración |

FK protege relaciones; UNIQUE protege SKU/email/clave idempotente; CHECK limita cantidades, estados y precios. JSONB se usa para fichas o snapshots variables, manteniendo relaciones SQL. El pool comparte hasta cinco conexiones. Una transacción debe usar el mismo cliente desde BEGIN hasta COMMIT/ROLLBACK; varias llamadas sueltas a pool.query no equivalen a una transacción.

`disponible = stock físico - reservas activas no vencidas`. El carrito no reserva. El pedido reserva, cancelar/vencer libera y aprobar consume. La salida física solo ocurre al confirmar un pago válido. Las salidas manuales también respetan reservas. Un reembolso no restituye inventario automáticamente en esta demo.

FOR UPDATE bloquea filas de productos en orden estable de IDs. Otra operación espera y después vuelve a consultar disponibilidad. El pedido también se bloquea al confirmar. No se mantienen bloqueos mientras se consulta Mercado Pago. Ordenar reduce conflictos; no garantiza ausencia universal de deadlocks.

Los importes del armador/carrito/pedido se calculan en centavos BigInt y salen como texto decimal: `"4500.00"`. Evita acumular decimales en punto flotante. JSON no serializa BigInt directamente. El CRUD de producto conserva Number por su contrato histórico, pero al cotizar SQL lee el precio como texto. No se acepta un total enviado por el navegador como autoridad.

## 7. Auth, permisos y OWASP

Registro normaliza email, admite solo email/password y crea usuario. bcrypt costo 10 usa salt; no es cifrado reversible. Se exigen ocho caracteres al registrar/cambiar y hasta 72 bytes UTF-8. Login firma HS256 con id/email/jti/exp por una hora. En cada petición el middleware verifica firma/algoritmo/exp, consulta usuario actual y sesión no revocada. Un claim admin no concede rol.

Logout revoca una sesión; cambiar contraseña revoca todas en una transacción. Decodificar un JWT no verifica autenticidad ni oculta sus datos. El navegador conserva Bearer en sessionStorage: es accesible a JavaScript; XSS sigue siendo un riesgo. No se afirma que haya cookies HttpOnly.

Se controla Host/puerto y Origin/Fetch Metadata, JSON sin compresión, tamaño y cabeceras. Postman sin Origin funciona con sus permisos; un cliente HTTP puede falsificar cabeceras, por lo que estas no reemplazan autenticación. SQL usa parámetros; columnas/orden se eligen de listas propias. UI escapa texto y aplica CSP. El PDF no acepta HTML/URLs externas.

Cuotas: API 300/min/IP; carrito 120/min/IP; pedidos 60/min/IP; crear pedido 10/min/cuenta; checkout/conciliación 5/min/cuenta compartidos; PDF 10/min/IP compartidos; registro 10/hora/IP; login cinco fallos/15 minutos por defecto; gateway 120/min/IP agregados. La IP proviene del socket. Los límites en memoria corresponden a un proceso.

Los logs contienen request ID, patrón de ruta, código y referencias internas acotadas; no cuerpo, Bearer, contraseña o tarjeta. La revisión tiene 67 casos HTTP y escenarios con proveedor controlado; no constituye certificación ASVS ni auditoría exhaustiva.

## 8. Armador y PCs privadas

listarOpciones reúne productos activos con ficha. La UI guía por pasos; la API revalida la plataforma DDR y los IDs/cantidades. validarConfiguracion consulta precios/fichas/stock y llama a comprobarPc. Son reglas propias sobre datos locales, no una llamada remota para decidir compatibilidad.

Se revisan socket, generación/formato/capacidad/módulos de RAM, necesidad de GPU, largo/ranuras, gabinete, potencia/formato/conectores de fuente, cooler/radiador/sockets/altura, RAM bajo cooler y almacenamiento/bahías/puertos. La estimación CPU + GPU + 50 W es orientativa. Un dato faltante produce pendiente, no compatibilidad inventada.

compatible puede ser true, false o null; estado distingue compatible/incompatible/incompleta; disponible informa stock por separado. Una combinación incompatible válida responde 200 con diagnóstico. Modo básico y completo tienen distinto alcance. El cooler de fábrica solo se agrega a costo cero si la ficha lo confirma; no es otra unidad de inventario.

Mis PCs conserva selección y referencia histórica, hasta cien por cuenta. Al recuperar vuelve a cotizar e informa cambio de precio. No reserva stock ni garantiza un precio comercial. Duplicar/comparar son operaciones de UI sobre endpoints existentes, no una nueva API por cada botón.

## 9. Carrito y pedido: versión, revisión y clave

El visitante guarda IDs/cantidades en localStorage. Al ingresar se sincroniza con el carrito privado, conservando reglas y avisos. Hasta treinta productos distintos y diez unidades por producto. Las repeticiones se consolidan y los reintentos de sincronización no suman ciegamente otra vez ambos borradores.

La versión protege escrituras concurrentes del carrito: una versión vieja devuelve 409. La revisión HMAC protege la cotización de precios/IDs/cantidades. La clave UUID v4 identifica una confirmación de pedido. Son mecanismos distintos del JWT y de la firma del webhook.

Crear pedido bloquea carrito, busca clave/hash, comprueba hasta tres pendientes, bloquea productos, revalida precio/disponibilidad, guarda snapshots/reservas y vacía carrito incrementando versión, todo en una transacción. Misma clave/contenido devuelve mismo pedido; clave reutilizada con otro contenido da conflicto. Una clave nueva expresa otra operación.

Estados: pendiente, confirmado, cancelado, vencido, en_revision. El worker vence reservas al arrancar y cada treinta segundos. Cancelar/vencer libera sin salida física. Vencer localmente no cancela automáticamente un pago remoto en procesamiento. Una aprobación posterior pasa a revisión sin descontar stock automáticamente.

## 10. Mercado Pago: aprobación, fallos y recuperación

Checkout Pro usa Orders API. El SDK crea una order manual desde precios históricos, referencia UUID y vigencia; el frontend redirige a checkout_url. Access Token queda privado y no hace falta Public Key para esta redirección alojada. Preferences se conserva solo como historial de migración.

El servidor comprueba vendedor test argentino, ID ORDTST, referencia, ARS, país, total, líneas y vigencia. Para aprobar exige una sola transacción de tarjeta/una cuota, acreditada por el total completo, sin devolución/contracargo. Una inconsistencia pasa a revisión. Cambiar `status=approved` en la URL no confirma nada.

El gateway verifica HMAC con data.id en minúsculas para el manifiesto, timestamp dentro de cinco minutos y request ID. Conserva ID canónico en mayúsculas. Valida cuerpo/query, tipo order, prueba y vendedor. Persiste recepción deduplicada antes de responder 200. El cuerpo avisa; el worker consulta el recurso real.

El worker principal corre cada cinco segundos, toma hasta cuatro trabajos, usa lease/SKIP LOCKED, consulta fuera de SQL y reintenta hasta ocho veces con espera creciente. Recupera abandonados tras 45 segundos. Bloqueos y restricciones únicas evitan doble salida; fechas del proveedor evitan retrocesos por actualizaciones viejas.

Si crear checkout pierde respuesta, se guarda desconocido y se busca por referencia antes de repetir un POST. Otro click no crea libremente otro intento. Rechazo/procesamiento no confirman stock. El evento observado transaction_attempt_failed conservaba processing/in_process: se consultó Orders, sin convertir solo su nombre en un rechazo definitivo.

## 11. PDF, migraciones, importación y respaldos

La cotización consulta precios actuales, muestra cooler cero, presupuesto y advertencias; no reserva. El comprobante exige pedido propio confirmado y pago approved/verificado; usa snapshots históricos y comprueba suma/total. Descargar no genera pagos ni movimientos.

PDFKit crea A4 con logo local, Manrope 400/700 incrustada y licencia OFL, tablas repetidas y páginas. Máximo doce páginas/tres MiB, cuota compartida y buffer completo antes de cabeceras. El navegador descarga un blob con Bearer en cabecera, no JWT en enlace. El comprobante aclara simulación y no es factura fiscal.

Las doce migraciones evolucionan esquema: base, índices, inventario, sesiones, armador, ampliación, origen, archivo de catálogo, carrito, pedidos, pagos y Orders. El ejecutor usa SHA-256/bloqueo asesor y rechaza una aplicada que cambió; agregar otra para evolucionar. No editar la historia de una base existente.

Semillas preparan datos; import-json migra explícitamente el recorrido previo; no hay sincronización automática. El importador Compra Gamer descarga primero, normaliza sin inventar campos y conserva procedencia. Stock propio es independiente del proveedor. No reemplazar catálogo en plena presentación con pedidos activos.

pg_dump genera formato custom sin contraseña en argumentos; restaurar acepta dump privado y crea una base nueva, preservando original. Verificar una restauración es parte de confiar en un backup. .backups y .local-data quedan fuera de Git.

## 12. Catálogo completo de endpoints

Los detalles siguientes se derivan de OpenAPI actual. IDs de ejemplo son ilustrativos: consultar primero catálogo/opciones de esa instalación. Cuenta requiere sesión; administrador exige rol actual; propietario exige que el objeto sea de esa cuenta. No contar CSS, SVG, páginas o recursos de Swagger como endpoints de negocio.

En Swagger desplegar operación, Try it out / Execute; para privado, login y solo token en Authorize. En Postman importar colección/entorno de ejemplo, completar credenciales en privado, usar raw/JSON y copiar manualmente versión, revisión e IDs. No exportar secretos. El contrato se contrasta con el código, no reemplaza su implementación.

### 1. GET /

**Función:** Comprobar que la API responde.

**Acceso:** Público; no requiere token.

**Recorrido:** app.js responde diagnóstico, sin repositorio.

**Respuestas:** 200: API en ejecución. No comprueba la salud de PostgreSQL. | 500: Error interno; la respuesta no expone datos privados..

### 2. POST /api/auth/register

**Función:** Registrar una cuenta con rol usuario.

**Acceso:** Público; no requiere token.

**Recorrido:** routesAuth -> authController -> authService / sesionesService -> usuariosRepository -> adaptador SQL/JSON; authMiddleware protege las operaciones privadas.

No acepta rol ni devuelve token. Iniciar sesión por separado. Límite: 10 intentos por hora e IP; responde 429 con Retry-After al superarlo.

**Cuerpo JSON:** email (obligatorio): string; largo máx. 254; password (obligatorio): string; largo mín. 8.

**Respuestas:** 201: Cuenta registrada. | 400: Solicitud inválida. details puede identificar los campos. | 403: Permisos insuficientes, Host no permitido o solicitud desde otro origen del navegador. | 409: Conflicto: email, SKU o categoría duplicados; stock insuficiente, ficha/precio inválidos o cambio concurrente. | 413: El cuerpo supera el tamaño permitido (API 100kb; gateway 20kb) o el PDF supera sus límites. | 415: Cuerpo con Content-Type distinto de application/json, contenido comprimido o codificación no soportada. | 429: Cuota general o límite específico de la operación agotado. Esperar Retry-After. | 500: Error interno; la respuesta no expone datos privados..

### 3. POST /api/auth/login

**Función:** Iniciar una sesión de una hora.

**Acceso:** Público; no requiere token.

**Recorrido:** routesAuth -> authController -> authService / sesionesService -> usuariosRepository -> adaptador SQL/JSON; authMiddleware protege las operaciones privadas.

Límite por IP compartido con cambio de contraseña: cinco intentos fallidos cada quince minutos por defecto. Los éxitos se descuentan. Copiar token en Authorize sin el prefijo Bearer.

**Cuerpo JSON:** email (obligatorio): string; largo máx. 254; password (obligatorio): string; largo mín. 1.

**Respuestas:** 200: Sesión creada. | 400: Solicitud inválida. details puede identificar los campos. | 401: Falta token, credenciales inválidas, sesión vencida o revocada. | 403: Permisos insuficientes, Host no permitido o solicitud desde otro origen del navegador. | 413: El cuerpo supera el tamaño permitido (API 100kb; gateway 20kb) o el PDF supera sus límites. | 415: Cuerpo con Content-Type distinto de application/json, contenido comprimido o codificación no soportada. | 429: Cuota general o límite específico de la operación agotado. Esperar Retry-After. | 500: Error interno; la respuesta no expone datos privados..

### 4. GET /api/auth/me

**Función:** Consultar cuenta y rol actuales.

**Acceso:** Cuenta con Bearer; propietario en recursos privados.

**Recorrido:** routesAuth -> authController -> authService / sesionesService -> usuariosRepository -> adaptador SQL/JSON; authMiddleware protege las operaciones privadas.

**Respuestas:** 200: Cuenta actual sin contraseña. | 401: Falta token, credenciales inválidas, sesión vencida o revocada. | 403: Permisos insuficientes, Host no permitido o solicitud desde otro origen del navegador. | 429: Cuota general o límite específico de la operación agotado. Esperar Retry-After. | 500: Error interno; la respuesta no expone datos privados..

### 5. POST /api/auth/logout

**Función:** Revocar la sesión actual.

**Acceso:** Cuenta con Bearer; propietario en recursos privados.

**Recorrido:** routesAuth -> authController -> authService / sesionesService -> usuariosRepository -> adaptador SQL/JSON; authMiddleware protege las operaciones privadas.

**Respuestas:** 200: Token revocado en el servidor. | 401: Falta token, credenciales inválidas, sesión vencida o revocada. | 403: Permisos insuficientes, Host no permitido o solicitud desde otro origen del navegador. | 429: Cuota general o límite específico de la operación agotado. Esperar Retry-After. | 500: Error interno; la respuesta no expone datos privados..

### 6. POST /api/auth/password

**Función:** Cambiar contraseña y revocar todas las sesiones.

**Acceso:** Cuenta con Bearer; propietario en recursos privados.

**Recorrido:** routesAuth -> authController -> authService / sesionesService -> usuariosRepository -> adaptador SQL/JSON; authMiddleware protege las operaciones privadas.

**Cuerpo JSON:** passwordActual (obligatorio): string; largo mín. 1; passwordNueva (obligatorio): string; largo mín. 8.

**Respuestas:** 200: Volver a iniciar sesión con la contraseña nueva. | 400: Solicitud inválida. details puede identificar los campos. | 401: Falta token, credenciales inválidas, sesión vencida o revocada. | 403: Permisos insuficientes, Host no permitido o solicitud desde otro origen del navegador. | 409: Conflicto: email, SKU o categoría duplicados; stock insuficiente, ficha/precio inválidos o cambio concurrente. | 413: El cuerpo supera el tamaño permitido (API 100kb; gateway 20kb) o el PDF supera sus límites. | 415: Cuerpo con Content-Type distinto de application/json, contenido comprimido o codificación no soportada. | 429: Cuota general o límite específico de la operación agotado. Esperar Retry-After. | 500: Error interno; la respuesta no expone datos privados..

### 7. GET /api/productos

**Función:** Buscar, filtrar y paginar el catálogo.

**Acceso:** Público con autenticación opcional; si se envía Bearer se verifica. Inactivos exige administrador.

**Recorrido:** routesProductos -> productosController -> productosService -> productosRepository; middleware de sesión/rol según la operación.

Público para productos activos. incluirInactivos=true exige administrador (401 sin token, 403 con rol usuario). Se rechazan parámetros desconocidos o repetidos. Búsqueda literal normalizada: todas las palabras deben coincidir en nombre, categoría, marca o SKU.

| Entrada | Ubicación | Regla |
| --- | --- | --- |
| buscar | query | string; largo máx. 100 |
| categoria | query | string; largo máx. 80. Coincidencia exacta normalizada. |
| precioMin | query | number; mín. 0; máx. 9007199254740991 |
| precioMax | query | number; mín. 0; máx. 9007199254740991. Mayor o igual a precioMin. |
| orden | query | string: id_asc, id_desc, nombre_asc, precio_asc, precio_desc |
| pagina | query | integer; mín. 1; máx. 1000000 |
| limite | query | integer; mín. 1; máx. 100 |
| incluirInactivos | query | boolean |

**Respuestas:** 200: Página del catálogo. | 400: Solicitud inválida. details puede identificar los campos. | 401: Falta token, credenciales inválidas, sesión vencida o revocada. | 403: Permisos insuficientes, Host no permitido o solicitud desde otro origen del navegador. | 429: Cuota general o límite específico de la operación agotado. Esperar Retry-After. | 500: Error interno; la respuesta no expone datos privados..

### 8. POST /api/productos

**Función:** Crear producto · administrador.

**Acceso:** Administrador con Bearer y rol actual.

**Recorrido:** routesProductos -> productosController -> productosService -> productosRepository; middleware de sesión/rol según la operación.

Stock inicial cero. No acepta stock ni id; el inventario se modifica con movimientos.

**Cuerpo JSON:** nombre (obligatorio): string; largo mín. 1; largo máx. 300; categoria: string; largo mín. 1; largo máx. 80; categoriaId: integer; mín. 1; máx. 9007199254740991; precio (obligatorio): number; mín. 0; máx. 9007199254740991; descripcion: string; largo máx. 2000; marca: string; largo mín. 1; largo máx. 80; sku: string; largo mín. 3; largo máx. 40; imagen: string: hero, teclado, teclado-compacto, auriculares, mouse, arduino, esp32, sensor, procesador, memoria, grafica, almacenamiento, motherboard, fuente, gabinete, monitor, conectividad, protoboard, cables, rele, pantalla, multimetro, soldador; activo: boolean; especificaciones: una de las variantes indicadas.

Ejemplo ilustrativo:

```json
{
  "nombre": "Multímetro digital de prueba",
  "categoria": "Electrónica",
  "precio": 32000,
  "imagen": "multimetro"
}
```

**Respuestas:** 201: Producto creado. | 400: Solicitud inválida. details puede identificar los campos. | 401: Falta token, credenciales inválidas, sesión vencida o revocada. | 403: Permisos insuficientes, Host no permitido o solicitud desde otro origen del navegador. | 409: Conflicto: email, SKU o categoría duplicados; stock insuficiente, ficha/precio inválidos o cambio concurrente. | 413: El cuerpo supera el tamaño permitido (API 100kb; gateway 20kb) o el PDF supera sus límites. | 415: Cuerpo con Content-Type distinto de application/json, contenido comprimido o codificación no soportada. | 429: Cuota general o límite específico de la operación agotado. Esperar Retry-After. | 500: Error interno; la respuesta no expone datos privados..

### 9. GET /api/productos/categorias

**Función:** Consultar categorías (alias del catálogo).

**Acceso:** Público; no requiere token.

**Recorrido:** routesProductos -> productosController -> productosService -> productosRepository; middleware de sesión/rol según la operación.

**Respuestas:** 200: Mismo resultado que GET /api/categorias. | 403: Permisos insuficientes, Host no permitido o solicitud desde otro origen del navegador. | 429: Cuota general o límite específico de la operación agotado. Esperar Retry-After. | 500: Error interno; la respuesta no expone datos privados..

### 10. GET /api/productos/{id}

**Función:** Consultar un producto.

**Acceso:** Público con autenticación opcional; si se envía Bearer se verifica. Inactivos exige administrador.

**Recorrido:** routesProductos -> productosController -> productosService -> productosRepository; middleware de sesión/rol según la operación.

Un producto inactivo devuelve 404, excepto cuando la solicitud incluye un token administrador.

**Respuestas:** 200: Detalle. | 400: Solicitud inválida. details puede identificar los campos. | 401: Falta token, credenciales inválidas, sesión vencida o revocada. | 403: Permisos insuficientes, Host no permitido o solicitud desde otro origen del navegador. | 404: Recurso inexistente o producto inactivo no visible. | 429: Cuota general o límite específico de la operación agotado. Esperar Retry-After. | 500: Error interno; la respuesta no expone datos privados..

### 11. PUT /api/productos/{id}

**Función:** Actualizar campos principales · administrador.

**Acceso:** Administrador con Bearer y rol actual.

**Recorrido:** routesProductos -> productosController -> productosService -> productosRepository; middleware de sesión/rol según la operación.

Exige nombre, precio y categoria o categoriaId. Los metadatos opcionales omitidos se conservan. No modifica stock.

**Cuerpo JSON:** nombre (obligatorio): string; largo mín. 1; largo máx. 300; categoria: string; largo mín. 1; largo máx. 80; categoriaId: integer; mín. 1; máx. 9007199254740991; precio (obligatorio): number; mín. 0; máx. 9007199254740991; descripcion: string; largo máx. 2000; marca: string; largo mín. 1; largo máx. 80; sku: string; largo mín. 3; largo máx. 40; imagen: string: hero, teclado, teclado-compacto, auriculares, mouse, arduino, esp32, sensor, procesador, memoria, grafica, almacenamiento, motherboard, fuente, gabinete, monitor, conectividad, protoboard, cables, rele, pantalla, multimetro, soldador; activo: boolean; especificaciones: una de las variantes indicadas.

**Respuestas:** 200: Producto actualizado. | 400: Solicitud inválida. details puede identificar los campos. | 401: Falta token, credenciales inválidas, sesión vencida o revocada. | 403: Permisos insuficientes, Host no permitido o solicitud desde otro origen del navegador. | 404: Recurso inexistente o producto inactivo no visible. | 409: Conflicto: email, SKU o categoría duplicados; stock insuficiente, ficha/precio inválidos o cambio concurrente. | 413: El cuerpo supera el tamaño permitido (API 100kb; gateway 20kb) o el PDF supera sus límites. | 415: Cuerpo con Content-Type distinto de application/json, contenido comprimido o codificación no soportada. | 429: Cuota general o límite específico de la operación agotado. Esperar Retry-After. | 500: Error interno; la respuesta no expone datos privados..

### 12. PATCH /api/productos/{id}

**Función:** Actualizar parcialmente o reactivar · administrador.

**Acceso:** Administrador con Bearer y rol actual.

**Recorrido:** routesProductos -> productosController -> productosService -> productosRepository; middleware de sesión/rol según la operación.

Enviar al menos un campo permitido. especificaciones:null quita la ficha; omitirla la conserva.

**Cuerpo JSON:** nombre: string; largo mín. 1; largo máx. 300; categoria: string; largo mín. 1; largo máx. 80; categoriaId: integer; mín. 1; máx. 9007199254740991; precio: number; mín. 0; máx. 9007199254740991; descripcion: string; largo máx. 2000; marca: string; largo mín. 1; largo máx. 80; sku: string; largo mín. 3; largo máx. 40; imagen: string: hero, teclado, teclado-compacto, auriculares, mouse, arduino, esp32, sensor, procesador, memoria, grafica, almacenamiento, motherboard, fuente, gabinete, monitor, conectividad, protoboard, cables, rele, pantalla, multimetro, soldador; activo: boolean; especificaciones: una de las variantes indicadas.

Ejemplo ilustrativo:

```json
{
  "activo": true
}
```

**Respuestas:** 200: Producto actualizado. | 400: Solicitud inválida. details puede identificar los campos. | 401: Falta token, credenciales inválidas, sesión vencida o revocada. | 403: Permisos insuficientes, Host no permitido o solicitud desde otro origen del navegador. | 404: Recurso inexistente o producto inactivo no visible. | 409: Conflicto: email, SKU o categoría duplicados; stock insuficiente, ficha/precio inválidos o cambio concurrente. | 413: El cuerpo supera el tamaño permitido (API 100kb; gateway 20kb) o el PDF supera sus límites. | 415: Cuerpo con Content-Type distinto de application/json, contenido comprimido o codificación no soportada. | 429: Cuota general o límite específico de la operación agotado. Esperar Retry-After. | 500: Error interno; la respuesta no expone datos privados..

### 13. DELETE /api/productos/{id}

**Función:** Desactivar conservando el historial · administrador.

**Acceso:** Administrador con Bearer y rol actual.

**Recorrido:** routesProductos -> productosController -> productosService -> productosRepository; middleware de sesión/rol según la operación.

Baja lógica reversible con PATCH activo:true. Conserva SKU y stock.

**Respuestas:** 200: Producto desactivado. | 400: Solicitud inválida. details puede identificar los campos. | 401: Falta token, credenciales inválidas, sesión vencida o revocada. | 403: Permisos insuficientes, Host no permitido o solicitud desde otro origen del navegador. | 404: Recurso inexistente o producto inactivo no visible. | 429: Cuota general o límite específico de la operación agotado. Esperar Retry-After. | 500: Error interno; la respuesta no expone datos privados..

### 14. GET /api/productos/{id}/movimientos

**Función:** Consultar historial de stock · administrador.

**Acceso:** Administrador con Bearer y rol actual.

**Recorrido:** routesProductos -> productosController -> productosService -> productosRepository; middleware de sesión/rol según la operación.

Orden de ID descendente. Solo pagina y limite; no permite modificar ni borrar el historial.

| Entrada | Ubicación | Regla |
| --- | --- | --- |
| pagina | query | integer; mín. 1; máx. 1000000 |
| limite | query | integer; mín. 1; máx. 100 |

**Respuestas:** 200: Página de movimientos. | 400: Solicitud inválida. details puede identificar los campos. | 401: Falta token, credenciales inválidas, sesión vencida o revocada. | 403: Permisos insuficientes, Host no permitido o solicitud desde otro origen del navegador. | 404: Recurso inexistente o producto inactivo no visible. | 429: Cuota general o límite específico de la operación agotado. Esperar Retry-After. | 500: Error interno; la respuesta no expone datos privados..

### 15. POST /api/productos/{id}/movimientos

**Función:** Registrar entrada o salida · administrador.

**Acceso:** Administrador con Bearer y rol actual.

**Recorrido:** routesProductos -> productosController -> productosService -> productosRepository; middleware de sesión/rol según la operación.

Bloquea la fila, registra auditoría y actualiza stock en una transacción SQL. Rechaza salidas sin unidades, desbordamientos y productos inactivos.

**Cuerpo JSON:** tipo (obligatorio): string: entrada, salida; cantidad (obligatorio): integer; mín. 1; máx. 1000000; motivo (obligatorio): string; largo mín. 3; largo máx. 500.

Ejemplo ilustrativo:

```json
{
  "tipo": "entrada",
  "cantidad": 5,
  "motivo": "Carga de demostración"
}
```

**Respuestas:** 201: Movimiento confirmado. | 400: Solicitud inválida. details puede identificar los campos. | 401: Falta token, credenciales inválidas, sesión vencida o revocada. | 403: Permisos insuficientes, Host no permitido o solicitud desde otro origen del navegador. | 404: Recurso inexistente o producto inactivo no visible. | 409: Conflicto: email, SKU o categoría duplicados; stock insuficiente, ficha/precio inválidos o cambio concurrente. | 413: El cuerpo supera el tamaño permitido (API 100kb; gateway 20kb) o el PDF supera sus límites. | 415: Cuerpo con Content-Type distinto de application/json, contenido comprimido o codificación no soportada. | 429: Cuota general o límite específico de la operación agotado. Esperar Retry-After. | 500: Error interno; la respuesta no expone datos privados..

### 16. GET /api/categorias

**Función:** Listar categorías con cantidad de productos activos.

**Acceso:** Público; no requiere token.

**Recorrido:** routesCategorias -> categoriasController -> categoriasService -> categoriasRepository -> adaptador SQL/JSON.

**Respuestas:** 200: Incluye categorías vacías. | 403: Permisos insuficientes, Host no permitido o solicitud desde otro origen del navegador. | 429: Cuota general o límite específico de la operación agotado. Esperar Retry-After. | 500: Error interno; la respuesta no expone datos privados..

### 17. POST /api/categorias

**Función:** Crear categoría · administrador.

**Acceso:** Administrador con Bearer y rol actual.

**Recorrido:** routesCategorias -> categoriasController -> categoriasService -> categoriasRepository -> adaptador SQL/JSON.

**Cuerpo JSON:** nombre (obligatorio): string; largo mín. 1; largo máx. 80.

**Respuestas:** 201: Categoría creada. | 400: Solicitud inválida. details puede identificar los campos. | 401: Falta token, credenciales inválidas, sesión vencida o revocada. | 403: Permisos insuficientes, Host no permitido o solicitud desde otro origen del navegador. | 409: Conflicto: email, SKU o categoría duplicados; stock insuficiente, ficha/precio inválidos o cambio concurrente. | 413: El cuerpo supera el tamaño permitido (API 100kb; gateway 20kb) o el PDF supera sus límites. | 415: Cuerpo con Content-Type distinto de application/json, contenido comprimido o codificación no soportada. | 429: Cuota general o límite específico de la operación agotado. Esperar Retry-After. | 500: Error interno; la respuesta no expone datos privados..

### 18. PUT /api/categorias/{id}

**Función:** Renombrar categoría · administrador.

**Acceso:** Administrador con Bearer y rol actual.

**Recorrido:** routesCategorias -> categoriasController -> categoriasService -> categoriasRepository -> adaptador SQL/JSON.

Mantiene el ID y las relaciones con productos. No hay borrado de categorías en esta versión.

**Cuerpo JSON:** nombre (obligatorio): string; largo mín. 1; largo máx. 80.

**Respuestas:** 200: Categoría actualizada. | 400: Solicitud inválida. details puede identificar los campos. | 401: Falta token, credenciales inválidas, sesión vencida o revocada. | 403: Permisos insuficientes, Host no permitido o solicitud desde otro origen del navegador. | 404: Recurso inexistente o producto inactivo no visible. | 409: Conflicto: email, SKU o categoría duplicados; stock insuficiente, ficha/precio inválidos o cambio concurrente. | 413: El cuerpo supera el tamaño permitido (API 100kb; gateway 20kb) o el PDF supera sus límites. | 415: Cuerpo con Content-Type distinto de application/json, contenido comprimido o codificación no soportada. | 429: Cuota general o límite específico de la operación agotado. Esperar Retry-After. | 500: Error interno; la respuesta no expone datos privados..

### 19. GET /api/configuraciones/opciones

**Función:** Listar componentes activos con ficha técnica.

**Acceso:** Público; no requiere token.

**Recorrido:** routesConfiguraciones -> configuracionesController -> configuracionesService -> compatibilidadPc y configuracionesRepository.

No acepta parámetros de consulta. Precios en cadenas decimales ARS. No reserva stock.

**Respuestas:** 200: Opciones actuales agrupadas por tipo. | 400: Solicitud inválida. details puede identificar los campos. | 403: Permisos insuficientes, Host no permitido o solicitud desde otro origen del navegador. | 409: Conflicto: email, SKU o categoría duplicados; stock insuficiente, ficha/precio inválidos o cambio concurrente. | 429: Cuota general o límite específico de la operación agotado. Esperar Retry-After. | 500: Error interno; la respuesta no expone datos privados..

### 20. POST /api/configuraciones/validar

**Función:** Validar compatibilidad y cotizar en el backend.

**Acceso:** Público; no requiere token.

**Recorrido:** routesConfiguraciones -> configuracionesController -> configuracionesService -> compatibilidadPc y configuracionesRepository.

Valida componentes y cotiza desde el almacenamiento. Incluye cooler del CPU solo con confirmación explícita de la ficha/presentación; no lo cobra ni descuenta dos veces. Sin datos devuelve pendientes y compatible:null. Incompatibilidades de negocio devuelven 200/compatible:false; IDs ausentes o inactivos 404. No reserva stock. Potencia y montaje son comprobaciones orientativas de las fichas, no una certificación.

**Cuerpo JSON:** procesadorId (obligatorio): integer; mín. 1; máx. 9007199254740991; motherboardId (obligatorio): integer; mín. 1; máx. 9007199254740991; memoriaId (obligatorio): integer; mín. 1; máx. 9007199254740991; cantidadMemorias: integer; mín. 1; máx. 8; graficaId: integer; mín. 1; máx. 9007199254740991; gabineteId: integer; mín. 1; máx. 9007199254740991; fuenteId: integer; mín. 1; máx. 9007199254740991; refrigeracionId: integer; mín. 1; máx. 9007199254740991; almacenamientoId: integer; mín. 1; máx. 9007199254740991; modo: string: basico, completo; cantidadAlmacenamiento: integer; mín. 1; máx. 8; refrigeracion: string: incluida, separada, pendiente; ubicacionRadiador: string: superior, frontal; presupuesto: number; mín. 0.01; máx. 9007199254740991; plataformaMemoria: string: DDR4, DDR5.

Ejemplo ilustrativo:

```json
{
  "modo": "completo",
  "procesadorId": 1,
  "motherboardId": 2,
  "memoriaId": 3,
  "refrigeracion": "incluida",
  "cantidadMemorias": 1
}
```

**Respuestas:** 200: Resultado de validación, incluso cuando es incompatible. | 400: Solicitud inválida. details puede identificar los campos. | 403: Permisos insuficientes, Host no permitido o solicitud desde otro origen del navegador. | 404: Recurso inexistente o producto inactivo no visible. | 409: Conflicto: email, SKU o categoría duplicados; stock insuficiente, ficha/precio inválidos o cambio concurrente. | 413: El cuerpo supera el tamaño permitido (API 100kb; gateway 20kb) o el PDF supera sus límites. | 415: Cuerpo con Content-Type distinto de application/json, contenido comprimido o codificación no soportada. | 429: Cuota general o límite específico de la operación agotado. Esperar Retry-After. | 500: Error interno; la respuesta no expone datos privados..

### 21. GET /api/configuraciones/mias

**Función:** Listar mis configuraciones guardadas.

**Acceso:** Cuenta con Bearer; propietario en recursos privados.

**Recorrido:** routesConfiguraciones -> configuracionesController -> armadosService -> armadosRepository; al cotizar reutiliza configuracionesService.

**Respuestas:** 200: Hasta 100 registros de la cuenta actual, más recientes primero. | 400: Solicitud inválida. details puede identificar los campos. | 401: Falta token, credenciales inválidas, sesión vencida o revocada. | 403: Permisos insuficientes, Host no permitido o solicitud desde otro origen del navegador. | 404: Recurso inexistente o producto inactivo no visible. | 409: Conflicto: email, SKU o categoría duplicados; stock insuficiente, ficha/precio inválidos o cambio concurrente. | 429: Cuota general o límite específico de la operación agotado. Esperar Retry-After. | 500: Error interno; la respuesta no expone datos privados..

### 22. POST /api/configuraciones/mias

**Función:** Guardar selección con cotización del servidor.

**Acceso:** Cuenta con Bearer; propietario en recursos privados.

**Recorrido:** routesConfiguraciones -> configuracionesController -> armadosService -> armadosRepository; al cotizar reutiliza configuracionesService.

Admite configuraciones incompletas para seguir después. No recibe cotización ni usuarioId. Máximo 100 por cuenta. No reserva inventario.

**Cuerpo JSON:** nombre (obligatorio): string; largo mín. 1; largo máx. 80; seleccion (obligatorio): object.

**Respuestas:** 201: Configuración guardada. | 400: Solicitud inválida. details puede identificar los campos. | 401: Falta token, credenciales inválidas, sesión vencida o revocada. | 403: Permisos insuficientes, Host no permitido o solicitud desde otro origen del navegador. | 404: Recurso inexistente o producto inactivo no visible. | 409: Conflicto: email, SKU o categoría duplicados; stock insuficiente, ficha/precio inválidos o cambio concurrente. | 413: El cuerpo supera el tamaño permitido (API 100kb; gateway 20kb) o el PDF supera sus límites. | 415: Cuerpo con Content-Type distinto de application/json, contenido comprimido o codificación no soportada. | 429: Cuota general o límite específico de la operación agotado. Esperar Retry-After. | 500: Error interno; la respuesta no expone datos privados..

### 23. GET /api/configuraciones/mias/{id}

**Función:** Recuperar mi PC y consultar precios actuales.

**Acceso:** Cuenta con Bearer; propietario en recursos privados.

**Recorrido:** routesConfiguraciones -> configuracionesController -> armadosService -> armadosRepository; al cotizar reutiliza configuracionesService.

**Respuestas:** 200: Referencia guardada y consulta actual, sin modificar la referencia. | 400: Solicitud inválida. details puede identificar los campos. | 401: Falta token, credenciales inválidas, sesión vencida o revocada. | 403: Permisos insuficientes, Host no permitido o solicitud desde otro origen del navegador. | 404: Recurso inexistente o producto inactivo no visible. | 409: Conflicto: email, SKU o categoría duplicados; stock insuficiente, ficha/precio inválidos o cambio concurrente. | 429: Cuota general o límite específico de la operación agotado. Esperar Retry-After. | 500: Error interno; la respuesta no expone datos privados..

### 24. PUT /api/configuraciones/mias/{id}

**Función:** Actualizar mi selección y su referencia.

**Acceso:** Cuenta con Bearer; propietario en recursos privados.

**Recorrido:** routesConfiguraciones -> configuracionesController -> armadosService -> armadosRepository; al cotizar reutiliza configuracionesService.

**Cuerpo JSON:** nombre (obligatorio): string; largo mín. 1; largo máx. 80; seleccion (obligatorio): object.

**Respuestas:** 200: Configuración actualizada. | 400: Solicitud inválida. details puede identificar los campos. | 401: Falta token, credenciales inválidas, sesión vencida o revocada. | 403: Permisos insuficientes, Host no permitido o solicitud desde otro origen del navegador. | 404: Recurso inexistente o producto inactivo no visible. | 409: Conflicto: email, SKU o categoría duplicados; stock insuficiente, ficha/precio inválidos o cambio concurrente. | 413: El cuerpo supera el tamaño permitido (API 100kb; gateway 20kb) o el PDF supera sus límites. | 415: Cuerpo con Content-Type distinto de application/json, contenido comprimido o codificación no soportada. | 429: Cuota general o límite específico de la operación agotado. Esperar Retry-After. | 500: Error interno; la respuesta no expone datos privados..

### 25. DELETE /api/configuraciones/mias/{id}

**Función:** Eliminar mi configuración.

**Acceso:** Cuenta con Bearer; propietario en recursos privados.

**Recorrido:** routesConfiguraciones -> configuracionesController -> armadosService -> armadosRepository; al cotizar reutiliza configuracionesService.

Solo afecta un registro de la cuenta actual. No borra productos ni movimientos. Una cuenta distinta recibe 404.

**Respuestas:** 200: Configuración eliminada. | 400: Solicitud inválida. details puede identificar los campos. | 401: Falta token, credenciales inválidas, sesión vencida o revocada. | 403: Permisos insuficientes, Host no permitido o solicitud desde otro origen del navegador. | 404: Recurso inexistente o producto inactivo no visible. | 409: Conflicto: email, SKU o categoría duplicados; stock insuficiente, ficha/precio inválidos o cambio concurrente. | 429: Cuota general o límite específico de la operación agotado. Esperar Retry-After. | 500: Error interno; la respuesta no expone datos privados..

### 26. GET /api/entorno

**Función:** Consultar el modo y las capacidades públicas.

**Acceso:** Público; no requiere token.

**Recorrido:** app.js -> config/entorno.js; expone capacidades públicas sin secretos.

Información pública de la instalación; sin secretos.

**Respuestas:** 200: No devuelve credenciales ni conexión. | 400: Solicitud inválida. details puede identificar los campos. | 403: Permisos insuficientes, Host no permitido o solicitud desde otro origen del navegador. | 404: Recurso inexistente o producto inactivo no visible. | 409: Conflicto: email, SKU o categoría duplicados; stock insuficiente, ficha/precio inválidos o cambio concurrente. | 413: El cuerpo supera el tamaño permitido (API 100kb; gateway 20kb) o el PDF supera sus límites. | 429: Cuota general o límite específico de la operación agotado. Esperar Retry-After. | 500: Error interno; la respuesta no expone datos privados..

### 27. POST /api/carrito/cotizar

**Función:** Cotizar una selección de visitante.

**Acceso:** Público; no requiere token.

**Recorrido:** routesCarrito -> carritoController -> carritoService -> carritoRepository y configuracionesRepository para cotizar.

No admite query params ni precios/usuarioId.

**Cuerpo JSON:** items (obligatorio): array; ítems máx. 60; elementos object.

**Respuestas:** 200: Precios actuales; no crea pedidos ni movimientos. | 400: Solicitud inválida. details puede identificar los campos. | 403: Permisos insuficientes, Host no permitido o solicitud desde otro origen del navegador. | 404: Recurso inexistente o producto inactivo no visible. | 409: Conflicto: email, SKU o categoría duplicados; stock insuficiente, ficha/precio inválidos o cambio concurrente. | 413: El cuerpo supera el tamaño permitido (API 100kb; gateway 20kb) o el PDF supera sus límites. | 415: Cuerpo con Content-Type distinto de application/json, contenido comprimido o codificación no soportada. | 429: Cuota general o límite específico de la operación agotado. Esperar Retry-After. | 500: Error interno; la respuesta no expone datos privados..

### 28. GET /api/carrito

**Función:** Consultar mi carrito.

**Acceso:** Cuenta con Bearer; propietario en recursos privados.

**Recorrido:** routesCarrito -> carritoController -> carritoService -> carritoRepository y configuracionesRepository para cotizar.

No admite query params ni precios/usuarioId.

**Respuestas:** 200: Precios actuales; no crea pedidos ni movimientos. | 400: Solicitud inválida. details puede identificar los campos. | 401: Falta token, credenciales inválidas, sesión vencida o revocada. | 403: Permisos insuficientes, Host no permitido o solicitud desde otro origen del navegador. | 404: Recurso inexistente o producto inactivo no visible. | 409: Conflicto: email, SKU o categoría duplicados; stock insuficiente, ficha/precio inválidos o cambio concurrente. | 413: El cuerpo supera el tamaño permitido (API 100kb; gateway 20kb) o el PDF supera sus límites. | 429: Cuota general o límite específico de la operación agotado. Esperar Retry-After. | 500: Error interno; la respuesta no expone datos privados. | 503: Función no habilitada, configuración de pagos incompleta o proveedor no disponible. Una order de resultado desconocido debe conciliarse; no repetir su creación..

### 29. DELETE /api/carrito

**Función:** Vaciar mi carrito.

**Acceso:** Cuenta con Bearer; propietario en recursos privados.

**Recorrido:** routesCarrito -> carritoController -> carritoService -> carritoRepository y configuracionesRepository para cotizar.

No admite query params ni precios/usuarioId.

**Cuerpo JSON:** version (obligatorio): integer; mín. 0; máx. 9007199254740991.

**Respuestas:** 200: Precios actuales; no crea pedidos ni movimientos. | 400: Solicitud inválida. details puede identificar los campos. | 401: Falta token, credenciales inválidas, sesión vencida o revocada. | 403: Permisos insuficientes, Host no permitido o solicitud desde otro origen del navegador. | 404: Recurso inexistente o producto inactivo no visible. | 409: Conflicto: email, SKU o categoría duplicados; stock insuficiente, ficha/precio inválidos o cambio concurrente. | 413: El cuerpo supera el tamaño permitido (API 100kb; gateway 20kb) o el PDF supera sus límites. | 415: Cuerpo con Content-Type distinto de application/json, contenido comprimido o codificación no soportada. | 429: Cuota general o límite específico de la operación agotado. Esperar Retry-After. | 500: Error interno; la respuesta no expone datos privados. | 503: Función no habilitada, configuración de pagos incompleta o proveedor no disponible. Una order de resultado desconocido debe conciliarse; no repetir su creación..

### 30. POST /api/carrito/items

**Función:** Agregar unidades.

**Acceso:** Cuenta con Bearer; propietario en recursos privados.

**Recorrido:** routesCarrito -> carritoController -> carritoService -> carritoRepository y configuracionesRepository para cotizar.

No admite query params ni precios/usuarioId.

**Cuerpo JSON:** productoId (obligatorio): integer; mín. 1; máx. 9007199254740991; cantidad (obligatorio): integer; mín. 1; máx. 10; version (obligatorio): integer; mín. 0; máx. 9007199254740991.

**Respuestas:** 200: Precios actuales; no crea pedidos ni movimientos. | 400: Solicitud inválida. details puede identificar los campos. | 401: Falta token, credenciales inválidas, sesión vencida o revocada. | 403: Permisos insuficientes, Host no permitido o solicitud desde otro origen del navegador. | 404: Recurso inexistente o producto inactivo no visible. | 409: Conflicto: email, SKU o categoría duplicados; stock insuficiente, ficha/precio inválidos o cambio concurrente. | 413: El cuerpo supera el tamaño permitido (API 100kb; gateway 20kb) o el PDF supera sus límites. | 415: Cuerpo con Content-Type distinto de application/json, contenido comprimido o codificación no soportada. | 429: Cuota general o límite específico de la operación agotado. Esperar Retry-After. | 500: Error interno; la respuesta no expone datos privados. | 503: Función no habilitada, configuración de pagos incompleta o proveedor no disponible. Una order de resultado desconocido debe conciliarse; no repetir su creación..

### 31. POST /api/carrito/importar

**Función:** Sincronizar selección de visitante.

**Acceso:** Cuenta con Bearer; propietario en recursos privados.

**Recorrido:** routesCarrito -> carritoController -> carritoService -> carritoRepository y configuracionesRepository para cotizar.

No admite query params ni precios/usuarioId. Combina con la cantidad mayor; repetir no suma otra vez.

**Cuerpo JSON:** items (obligatorio): array; ítems máx. 60; elementos object; version (obligatorio): integer; mín. 0; máx. 9007199254740991.

**Respuestas:** 200: Precios actuales; no crea pedidos ni movimientos. | 400: Solicitud inválida. details puede identificar los campos. | 401: Falta token, credenciales inválidas, sesión vencida o revocada. | 403: Permisos insuficientes, Host no permitido o solicitud desde otro origen del navegador. | 404: Recurso inexistente o producto inactivo no visible. | 409: Conflicto: email, SKU o categoría duplicados; stock insuficiente, ficha/precio inválidos o cambio concurrente. | 413: El cuerpo supera el tamaño permitido (API 100kb; gateway 20kb) o el PDF supera sus límites. | 415: Cuerpo con Content-Type distinto de application/json, contenido comprimido o codificación no soportada. | 429: Cuota general o límite específico de la operación agotado. Esperar Retry-After. | 500: Error interno; la respuesta no expone datos privados. | 503: Función no habilitada, configuración de pagos incompleta o proveedor no disponible. Una order de resultado desconocido debe conciliarse; no repetir su creación..

### 32. PATCH /api/carrito/items/{productoId}

**Función:** Cambiar cantidad.

**Acceso:** Cuenta con Bearer; propietario en recursos privados.

**Recorrido:** routesCarrito -> carritoController -> carritoService -> carritoRepository y configuracionesRepository para cotizar.

No admite query params ni precios/usuarioId.

**Cuerpo JSON:** cantidad (obligatorio): integer; mín. 1; máx. 10; version (obligatorio): integer; mín. 0; máx. 9007199254740991.

**Respuestas:** 200: Precios actuales; no crea pedidos ni movimientos. | 400: Solicitud inválida. details puede identificar los campos. | 401: Falta token, credenciales inválidas, sesión vencida o revocada. | 403: Permisos insuficientes, Host no permitido o solicitud desde otro origen del navegador. | 404: Recurso inexistente o producto inactivo no visible. | 409: Conflicto: email, SKU o categoría duplicados; stock insuficiente, ficha/precio inválidos o cambio concurrente. | 413: El cuerpo supera el tamaño permitido (API 100kb; gateway 20kb) o el PDF supera sus límites. | 415: Cuerpo con Content-Type distinto de application/json, contenido comprimido o codificación no soportada. | 429: Cuota general o límite específico de la operación agotado. Esperar Retry-After. | 500: Error interno; la respuesta no expone datos privados. | 503: Función no habilitada, configuración de pagos incompleta o proveedor no disponible. Una order de resultado desconocido debe conciliarse; no repetir su creación..

### 33. DELETE /api/carrito/items/{productoId}

**Función:** Quitar producto.

**Acceso:** Cuenta con Bearer; propietario en recursos privados.

**Recorrido:** routesCarrito -> carritoController -> carritoService -> carritoRepository y configuracionesRepository para cotizar.

No admite query params ni precios/usuarioId.

**Cuerpo JSON:** version (obligatorio): integer; mín. 0; máx. 9007199254740991.

**Respuestas:** 200: Precios actuales; no crea pedidos ni movimientos. | 400: Solicitud inválida. details puede identificar los campos. | 401: Falta token, credenciales inválidas, sesión vencida o revocada. | 403: Permisos insuficientes, Host no permitido o solicitud desde otro origen del navegador. | 404: Recurso inexistente o producto inactivo no visible. | 409: Conflicto: email, SKU o categoría duplicados; stock insuficiente, ficha/precio inválidos o cambio concurrente. | 413: El cuerpo supera el tamaño permitido (API 100kb; gateway 20kb) o el PDF supera sus límites. | 415: Cuerpo con Content-Type distinto de application/json, contenido comprimido o codificación no soportada. | 429: Cuota general o límite específico de la operación agotado. Esperar Retry-After. | 500: Error interno; la respuesta no expone datos privados. | 503: Función no habilitada, configuración de pagos incompleta o proveedor no disponible. Una order de resultado desconocido debe conciliarse; no repetir su creación..

### 34. GET /api/pedidos

**Función:** Consultar mis pedidos paginados.

**Acceso:** Cuenta con Bearer; propietario en recursos privados.

**Recorrido:** routesPedidos -> pedidosController -> pedidosService -> pedidosRepository; sesión y propietario antes de operar.

Solo demo. Límite general: 60 peticiones por minuto e IP. Respuesta no-store. No acepta propietario, precios ni estados proporcionados por el cliente. Ordenados por ID descendente. El estado efectivo es vencido al cumplirse venceEn, aunque el proceso de actualización aún no haya persistido ese estado.

| Entrada | Ubicación | Regla |
| --- | --- | --- |
| pagina | query | integer; mín. 1; máx. 1000000 |
| limite | query | integer; mín. 1; máx. 100 |

**Respuestas:** 200: Operación completada. | 400: Solicitud inválida. details puede identificar los campos. | 401: Falta token, credenciales inválidas, sesión vencida o revocada. | 403: Permisos insuficientes, Host no permitido o solicitud desde otro origen del navegador. | 404: Recurso inexistente o producto inactivo no visible. | 409: Conflicto: email, SKU o categoría duplicados; stock insuficiente, ficha/precio inválidos o cambio concurrente. | 413: El cuerpo supera el tamaño permitido (API 100kb; gateway 20kb) o el PDF supera sus límites. | 429: Cuota general o límite específico de la operación agotado. Esperar Retry-After. | 500: Error interno; la respuesta no expone datos privados. | 503: Función no habilitada, configuración de pagos incompleta o proveedor no disponible. Una order de resultado desconocido debe conciliarse; no repetir su creación..

### 35. POST /api/pedidos

**Función:** Confirmar pedido y reservar sus unidades.

**Acceso:** Cuenta con Bearer; propietario en recursos privados.

**Recorrido:** routesPedidos -> pedidosController -> pedidosService -> pedidosRepository; sesión y propietario antes de operar.

Solo demo. Límite general: 60 peticiones por minuto e IP. Respuesta no-store. No acepta propietario, precios ni estados proporcionados por el cliente. Hasta 10 confirmaciones/minuto/cuenta y tres pedidos pendientes no vencidos. Copiar version y revision de GET /api/carrito. Misma clave y contenido devuelve el pedido original (200); contenido distinto, carrito/precios cambiados o unidades insuficientes devuelve 409 sin crear otro pedido. Primera creación: 201. Congela precios y vacía el carrito en una transacción; reserva por RESERVA_MINUTOS (15 predeterminado).

**Cuerpo JSON:** version (obligatorio): integer; mín. 0; máx. 9007199254740991; revision (obligatorio): string; claveIdempotencia (obligatorio): string.

**Respuestas:** 200: Operación completada. | 201: Pedido creado y unidades reservadas. No se efectuó ningún cobro. | 400: Solicitud inválida. details puede identificar los campos. | 401: Falta token, credenciales inválidas, sesión vencida o revocada. | 403: Permisos insuficientes, Host no permitido o solicitud desde otro origen del navegador. | 404: Recurso inexistente o producto inactivo no visible. | 409: Conflicto: email, SKU o categoría duplicados; stock insuficiente, ficha/precio inválidos o cambio concurrente. | 413: El cuerpo supera el tamaño permitido (API 100kb; gateway 20kb) o el PDF supera sus límites. | 415: Cuerpo con Content-Type distinto de application/json, contenido comprimido o codificación no soportada. | 429: Cuota general o límite específico de la operación agotado. Esperar Retry-After. | 500: Error interno; la respuesta no expone datos privados. | 503: Función no habilitada, configuración de pagos incompleta o proveedor no disponible. Una order de resultado desconocido debe conciliarse; no repetir su creación..

### 36. GET /api/pedidos/{id}

**Función:** Consultar un pedido propio.

**Acceso:** Cuenta con Bearer; propietario en recursos privados.

**Recorrido:** routesPedidos -> pedidosController -> pedidosService -> pedidosRepository; sesión y propietario antes de operar.

Solo demo. Límite general: 60 peticiones por minuto e IP. Respuesta no-store. No acepta propietario, precios ni estados proporcionados por el cliente.

| Entrada | Ubicación | Regla |
| --- | --- | --- |
| id (obligatorio) | path | integer; mín. 1; máx. 9007199254740991 |

**Respuestas:** 200: Operación completada. | 400: Solicitud inválida. details puede identificar los campos. | 401: Falta token, credenciales inválidas, sesión vencida o revocada. | 403: Permisos insuficientes, Host no permitido o solicitud desde otro origen del navegador. | 404: Recurso inexistente o producto inactivo no visible. | 409: Conflicto: email, SKU o categoría duplicados; stock insuficiente, ficha/precio inválidos o cambio concurrente. | 413: El cuerpo supera el tamaño permitido (API 100kb; gateway 20kb) o el PDF supera sus límites. | 429: Cuota general o límite específico de la operación agotado. Esperar Retry-After. | 500: Error interno; la respuesta no expone datos privados. | 503: Función no habilitada, configuración de pagos incompleta o proveedor no disponible. Una order de resultado desconocido debe conciliarse; no repetir su creación..

### 37. POST /api/pedidos/{id}/cancelar

**Función:** Cancelar una reserva propia.

**Acceso:** Cuenta con Bearer; propietario en recursos privados.

**Recorrido:** routesPedidos -> pedidosController -> pedidosService -> pedidosRepository; sesión y propietario antes de operar.

Solo demo. Límite general: 60 peticiones por minuto e IP. Respuesta no-store. No acepta propietario, precios ni estados proporcionados por el cliente. Repetible: un pedido ya cancelado o vencido conserva su estado. Un pedido ajeno responde 404. Libera las reservas sin aumentar el stock físico ni registrar una entrada. No repone artículos en el carrito. Un pedido confirmado o en revisión responde 409; cancelar una reserva no reembolsa pagos.

| Entrada | Ubicación | Regla |
| --- | --- | --- |
| id (obligatorio) | path | integer; mín. 1; máx. 9007199254740991 |

**Cuerpo JSON:** .

**Respuestas:** 200: Operación completada. | 400: Solicitud inválida. details puede identificar los campos. | 401: Falta token, credenciales inválidas, sesión vencida o revocada. | 403: Permisos insuficientes, Host no permitido o solicitud desde otro origen del navegador. | 404: Recurso inexistente o producto inactivo no visible. | 409: Conflicto: email, SKU o categoría duplicados; stock insuficiente, ficha/precio inválidos o cambio concurrente. | 413: El cuerpo supera el tamaño permitido (API 100kb; gateway 20kb) o el PDF supera sus límites. | 415: Cuerpo con Content-Type distinto de application/json, contenido comprimido o codificación no soportada. | 429: Cuota general o límite específico de la operación agotado. Esperar Retry-After. | 500: Error interno; la respuesta no expone datos privados. | 503: Función no habilitada, configuración de pagos incompleta o proveedor no disponible. Una order de resultado desconocido debe conciliarse; no repetir su creación..

### 38. POST /api/pedidos/{id}/checkout

**Función:** Obtener checkout de prueba de un pedido propio.

**Acceso:** Cuenta con Bearer; propietario en recursos privados.

**Recorrido:** routesPedidos -> pagosController -> pagosService -> integrations/mercadopago y pagosRepository; consulta/persistencia separadas.

Solo demo con MP_HABILITADO=true y configuración de prueba válida. Cuerpo vacío. 5/minuto/cuenta combinado con conciliar. Checkout Pro vía Orders API: valida vendedor test_user, crea type=online y processing_mode=manual con importes string e idempotencia estable. Verifica ID ORDTST, receptor, país ARG, ARS, referencia, líneas, total, vigencia y checkout_url vinculado al mismo order_id. Una sola creación por pedido; respuesta perdida se concilia sin repetir POST. No inicia checkout con menos de un minuto de reserva. No acepta importes, URLs o estados del cliente ni envía datos personales de GEB al proveedor.

| Entrada | Ubicación | Regla |
| --- | --- | --- |
| id (obligatorio) | path | integer; mín. 1; máx. 9007199254740991 |

**Cuerpo JSON:** .

**Respuestas:** 200: Operación completada. | 400: Solicitud inválida. details puede identificar los campos. | 401: Falta token, credenciales inválidas, sesión vencida o revocada. | 403: Permisos insuficientes, Host no permitido o solicitud desde otro origen del navegador. | 404: Recurso inexistente o producto inactivo no visible. | 409: Conflicto: email, SKU o categoría duplicados; stock insuficiente, ficha/precio inválidos o cambio concurrente. | 413: El cuerpo supera el tamaño permitido (API 100kb; gateway 20kb) o el PDF supera sus límites. | 415: Cuerpo con Content-Type distinto de application/json, contenido comprimido o codificación no soportada. | 429: Cuota general o límite específico de la operación agotado. Esperar Retry-After. | 500: Error interno; la respuesta no expone datos privados. | 503: Función no habilitada, configuración de pagos incompleta o proveedor no disponible. Una order de resultado desconocido debe conciliarse; no repetir su creación..

### 39. POST /api/pedidos/{id}/conciliar

**Función:** Consultar el pago de prueba en Mercado Pago.

**Acceso:** Cuenta con Bearer; propietario en recursos privados.

**Recorrido:** routesPedidos -> pagosController -> pagosService -> integrations/mercadopago y pagosRepository; consulta/persistencia separadas.

Solo propietario; cuerpo vacío. 5/minuto/cuenta combinado con checkout. Consulta GET /v1/orders/{id}; si se perdió la creación busca por referencia y fechas de la reserva, máximo cinco resultados. Verifica order de prueba ORDTST, vendedor, ARG, ARS, ítems y total exacto. Solo processed/accredited con una transacción de tarjeta acreditada completa y una cuota puede confirmar. Tardíos, múltiples, devoluciones, contracargos o datos incoherentes pasan a revisión sin repetir salidas. No confía en la URL de retorno. Los estados de pago del DTO se normalizan a approved, pending, in_process, authorized, rejected, cancelled, refunded o desconocido.

| Entrada | Ubicación | Regla |
| --- | --- | --- |
| id (obligatorio) | path | integer; mín. 1; máx. 9007199254740991 |

**Cuerpo JSON:** .

**Respuestas:** 200: Operación completada. | 400: Solicitud inválida. details puede identificar los campos. | 401: Falta token, credenciales inválidas, sesión vencida o revocada. | 403: Permisos insuficientes, Host no permitido o solicitud desde otro origen del navegador. | 404: Recurso inexistente o producto inactivo no visible. | 409: Conflicto: email, SKU o categoría duplicados; stock insuficiente, ficha/precio inválidos o cambio concurrente. | 413: El cuerpo supera el tamaño permitido (API 100kb; gateway 20kb) o el PDF supera sus límites. | 415: Cuerpo con Content-Type distinto de application/json, contenido comprimido o codificación no soportada. | 429: Cuota general o límite específico de la operación agotado. Esperar Retry-After. | 500: Error interno; la respuesta no expone datos privados. | 503: Función no habilitada, configuración de pagos incompleta o proveedor no disponible. Una order de resultado desconocido debe conciliarse; no repetir su creación..

### 40. POST /api/webhooks/mercadopago

**Función:** Recibir una notificación firmada de order de prueba.

**Acceso:** Firma HMAC del proveedor; no Bearer.

**Recorrido:** gateway/app -> routesWebhooks -> pagosController -> pagosService -> validarWebhook -> pagosRepository; el worker consulta Orders después.

Sin JWT; requiere HMAC del SDK con data.id normalizado a minúsculas y timestamp dentro de cinco minutos. Solo type=order, live_mode=false y vendedor esperado; data.id coincide con la query firmada y debe identificar una order ORDTST. Persiste identificador y clave antes del 200. Deduplica reenvíos; el worker consulta GET /v1/orders/{id} antes de cambiar pedidos en una transacción. El cuerpo no aprueba compras. 120/min/IP en la app; en el gateway es un límite agregado del túnel, con JSON 20kb. Túnel solo al gateway 3013, sin auth, catálogo ni administración.

| Entrada | Ubicación | Regla |
| --- | --- | --- |
| data.id (obligatorio) | query | string |
| x-signature (obligatorio) | header | string. ts=TIMESTAMP,v1=HMAC_HEX. El manifiesto usa data.id en minúsculas. No pegar el secreto; la firma la envía Mercado Pago. |
| x-request-id (obligatorio) | header | string; largo máx. 120 |

**Cuerpo JSON:** type (obligatorio): string: order; data (obligatorio): object; live_mode (obligatorio): boolean: false; user_id (obligatorio): una de las variantes indicadas.

**Respuestas:** 200: Notificación persistida o duplicada; todavía no implica un pago confirmado. | 400: Solicitud inválida. details puede identificar los campos. | 401: Falta token, credenciales inválidas, sesión vencida o revocada. | 403: Permisos insuficientes, Host no permitido o solicitud desde otro origen del navegador. | 404: Recurso inexistente o producto inactivo no visible. | 409: Conflicto: email, SKU o categoría duplicados; stock insuficiente, ficha/precio inválidos o cambio concurrente. | 413: El cuerpo supera el tamaño permitido (API 100kb; gateway 20kb) o el PDF supera sus límites. | 415: Cuerpo con Content-Type distinto de application/json, contenido comprimido o codificación no soportada. | 429: Cuota general o límite específico de la operación agotado. Esperar Retry-After. | 500: Error interno; la respuesta no expone datos privados. | 503: Función no habilitada, configuración de pagos incompleta o proveedor no disponible. Una order de resultado desconocido debe conciliarse; no repetir su creación..

### 41. POST /api/configuraciones/pdf

**Función:** Descargar cotización PDF desde una selección.

**Acceso:** Público; no requiere token.

**Recorrido:** Router de configuraciones/pedidos -> pdfController -> pdfService -> configuracionesService o pedidosService -> repositorios -> pdf/documento.js.

Público. Reutiliza la validación del armador: solo IDs, cantidades y opciones admitidas; precios/fichas/stock se vuelven a consultar en el servidor. Incluye cooler de fábrica a costo cero cuando corresponde. Admite combinaciones incompletas o incompatibles y muestra sus observaciones; requiere CPU, motherboard y RAM válidos. No acepta precios, HTML, imágenes, URL o rutas. No admite query. Las dos rutas PDF comparten 10 solicitudes/minuto/IP; máximo 12 páginas y 3 MiB. No reserva stock.

**Cuerpo JSON:** procesadorId (obligatorio): integer; mín. 1; máx. 9007199254740991; motherboardId (obligatorio): integer; mín. 1; máx. 9007199254740991; memoriaId (obligatorio): integer; mín. 1; máx. 9007199254740991; cantidadMemorias: integer; mín. 1; máx. 8; graficaId: integer; mín. 1; máx. 9007199254740991; gabineteId: integer; mín. 1; máx. 9007199254740991; fuenteId: integer; mín. 1; máx. 9007199254740991; refrigeracionId: integer; mín. 1; máx. 9007199254740991; almacenamientoId: integer; mín. 1; máx. 9007199254740991; modo: string: basico, completo; cantidadAlmacenamiento: integer; mín. 1; máx. 8; refrigeracion: string: incluida, separada, pendiente; ubicacionRadiador: string: superior, frontal; presupuesto: number; mín. 0.01; máx. 9007199254740991; plataformaMemoria: string: DDR4, DDR5.

Ejemplo ilustrativo:

```json
{
  "modo": "completo",
  "procesadorId": 1,
  "motherboardId": 2,
  "memoriaId": 3,
  "refrigeracion": "incluida",
  "cantidadMemorias": 1
}
```

**Respuestas:** 200: PDF generado con logo y fuentes locales, totales exactos y páginas numeradas. | 400: Solicitud inválida. details puede identificar los campos. | 403: Permisos insuficientes, Host no permitido o solicitud desde otro origen del navegador. | 404: Recurso inexistente o producto inactivo no visible. | 409: Conflicto: email, SKU o categoría duplicados; stock insuficiente, ficha/precio inválidos o cambio concurrente. | 413: El cuerpo supera el tamaño permitido (API 100kb; gateway 20kb) o el PDF supera sus límites. | 415: Cuerpo con Content-Type distinto de application/json, contenido comprimido o codificación no soportada. | 429: Cuota general o límite específico de la operación agotado. Esperar Retry-After. | 500: Error interno; la respuesta no expone datos privados..

### 42. GET /api/pedidos/{id}/pdf

**Función:** Descargar el comprobante de un pedido demo confirmado propio.

**Acceso:** Cuenta con Bearer; propietario en recursos privados.

**Recorrido:** Router de configuraciones/pedidos -> pdfController -> pdfService -> configuracionesService o pedidosService -> repositorios -> pdf/documento.js.

Solo propietario y base demo. Comprueba JWT/sesión, propiedad y pago aprobado verificado; pedido ajeno o inexistente: 404, incluso para admin. Un pedido sin pago confirmado devuelve 409. Usa precios/cantidades/SKU históricos del pedido, sin recalcular el catálogo. No contiene correo, tokens, referencias privadas ni datos de tarjeta. No admite query. Comparte el límite de PDF de 10/min/IP y conserva el límite general de pedidos. Descargar no genera pagos ni movimientos de stock.

| Entrada | Ubicación | Regla |
| --- | --- | --- |
| id (obligatorio) | path | integer; mín. 1; máx. 9007199254740991 |

**Respuestas:** 200: PDF generado con logo y fuentes locales, totales exactos y páginas numeradas. | 400: Solicitud inválida. details puede identificar los campos. | 401: Falta token, credenciales inválidas, sesión vencida o revocada. | 403: Permisos insuficientes, Host no permitido o solicitud desde otro origen del navegador. | 404: Recurso inexistente o producto inactivo no visible. | 409: Conflicto: email, SKU o categoría duplicados; stock insuficiente, ficha/precio inválidos o cambio concurrente. | 413: El cuerpo supera el tamaño permitido (API 100kb; gateway 20kb) o el PDF supera sus límites. | 429: Cuota general o límite específico de la operación agotado. Esperar Retry-After. | 500: Error interno; la respuesta no expone datos privados. | 503: Función no habilitada, configuración de pagos incompleta o proveedor no disponible. Una order de resultado desconocido debe conciliarse; no repetir su creación..



## 13. Cada carpeta, archivo y dependencia

Este inventario cubre código propio y recursos de entrega. Las dependencias enumeradas son importaciones reales del archivo; una importación no significa que todas las funciones se ejecuten en cada solicitud. node_modules, .git, datos privados y respaldos se explican por su responsabilidad, no por su contenido secreto.

### src/app.js

Compone Express, protecciones, parsers JSON, routers, catálogo, Swagger, 404 y errorHandler; exporta app sin listen.

**Depende de:** src/middlewares/seguridadHttp.js; src/routes/routesProductos.js; src/routes/routesAuth.js; src/routes/routesCategorias.js; src/routes/routesConfiguraciones.js; src/routes/routesDocs.js; src/routes/routesCarrito.js; src/routes/routesPedidos.js; src/routes/routesWebhooks.js; src/config/entorno.js; src/utils/ApiError.js; src/middlewares/errorHandler.js.

**Entrada/uso:** src/server.js.

### src/config/database.js

Selecciona STORAGE_DRIVER y valida la conexión PostgreSQL. No abre el pool por sí solo.

**Exportaciones:** storageDriver, obtenerConfiguracionPostgres.

**Entrada/uso:** src/config/entorno.js; src/config/mercadopago.js; src/config/pool.js; src/database/crearBase.js; src/database/respaldos.js; src/database/sembrarArmador.js; src/database/sembrarCatalogo.js; src/repositories/armadosRepository.js; src/repositories/categoriasRepository.js; src/repositories/configuracionesRepository.js; src/repositories/productosRepository.js; src/repositories/usuariosRepository.js; src/server.js; src/services/carritoService.js; src/services/pedidosService.js; scripts/compragamer.js; scripts/preparar-demo.js.

### src/config/entorno.js

Expone modo/capacidades y reservaMinutos; impide demo sobre una base no prevista.

**Exportaciones:** reservaMinutos, entorno.

**Depende de:** src/config/database.js; src/config/mercadopago.js.

**Entrada/uso:** src/app.js; src/services/carritoService.js; src/services/pedidosService.js.

### src/config/env.js

Valida JWT_SECRET, puerto y límites de login antes de escuchar solicitudes.

**Exportaciones:** config.

**Entrada/uso:** src/gateway.js; src/middlewares/authMiddleware.js; src/middlewares/loginLimiter.js; src/server.js; src/services/authService.js; src/utils/revisionCarrito.js.

### src/config/mercadopago.js

Valida habilitación exclusiva en demo, credencial, firma, vendedor y origen HTTPS permitido.

**Exportaciones:** mpConfig.

**Depende de:** src/config/database.js; src/utils/checkoutUrl.js.

**Entrada/uso:** src/config/entorno.js; src/gateway.js; src/integrations/mercadopago.js; src/repositories/pedidosRepository.js; src/services/pagosService.js; src/validators/webhook.js.

### src/config/pool.js

Crea/reutiliza el pool, captura fallos y verifica tablas esperadas; permite cierre limpio.

**Exportaciones:** obtenerPool, cerrarPool, verificarAlmacenamiento.

**Depende de:** src/config/database.js.

**Entrada/uso:** src/database/importarJson.js; src/database/migraciones.js; src/database/transaccion.js; src/gateway.js; src/repositories/armadosRepository.js; src/repositories/carritoRepository.js; src/repositories/pagosRepository.js; src/repositories/pedidosRepository.js; src/repositories/postgres/categoriasRepository.js; src/repositories/postgres/configuracionesRepository.js; src/repositories/postgres/productosRepository.js; src/repositories/postgres/usuariosRepository.js; src/server.js; scripts/cambiar-rol.js; scripts/compragamer.js; scripts/database.js; scripts/preparar-demo.js; scripts/seed-armador.js; scripts/seed.js.

### src/config/servidorHttp.js

Fija límites de recepción de cabeceras/cuerpo, keep-alive y solicitudes por socket.

**Exportaciones:** configurarServidorHttp.

**Entrada/uso:** src/gateway.js; src/server.js.

### src/controllers/authController.js

Adaptador HTTP del módulo: toma body/query/params/usuario, invoca servicios y construye JSON o PDF con su código.

**Exportaciones:** me, logout, password, registrar, login.

**Depende de:** src/services/authService.js; src/services/sesionesService.js.

**Entrada/uso:** src/routes/routesAuth.js.

### src/controllers/carritoController.js

Adaptador HTTP del módulo: toma body/query/params/usuario, invoca servicios y construye JSON o PDF con su código.

**Exportaciones:** cotizar, listar, agregar, importar, cantidad, quitar, vaciar, sinQuery.

**Depende de:** src/services/carritoService.js; src/validators/carrito.js; src/validators/validaciones.js; src/utils/ApiError.js.

**Entrada/uso:** src/routes/routesCarrito.js.

### src/controllers/categoriasController.js

Adaptador HTTP del módulo: toma body/query/params/usuario, invoca servicios y construye JSON o PDF con su código.

**Exportaciones:** listar, crear, actualizar.

**Depende de:** src/services/categoriasService.js.

**Entrada/uso:** src/routes/routesCategorias.js.

### src/controllers/configuracionesController.js

Adaptador HTTP del módulo: toma body/query/params/usuario, invoca servicios y construye JSON o PDF con su código.

**Exportaciones:** mias, guardar, obtener, eliminar, opciones, validar.

**Depende de:** src/services/configuracionesService.js; src/utils/ApiError.js; src/services/armadosService.js.

**Entrada/uso:** src/routes/routesConfiguraciones.js.

### src/controllers/pagosController.js

Adaptador HTTP del módulo: toma body/query/params/usuario, invoca servicios y construye JSON o PDF con su código.

**Exportaciones:** checkout, conciliar, webhook.

**Depende de:** src/services/pagosService.js.

**Entrada/uso:** src/routes/routesPedidos.js; src/routes/routesWebhooks.js.

### src/controllers/pdfController.js

Adaptador HTTP del módulo: toma body/query/params/usuario, invoca servicios y construye JSON o PDF con su código.

**Exportaciones:** sinQueryPdf, cotizacion, comprobante.

**Depende de:** src/services/pdfService.js; src/utils/ApiError.js.

**Entrada/uso:** src/routes/routesConfiguraciones.js; src/routes/routesPedidos.js.

### src/controllers/pedidosController.js

Adaptador HTTP del módulo: toma body/query/params/usuario, invoca servicios y construye JSON o PDF con su código.

**Exportaciones:** crear, listar, obtener, cancelar, sinQuery.

**Depende de:** src/services/pedidosService.js; src/utils/ApiError.js.

**Entrada/uso:** src/routes/routesPedidos.js.

### src/controllers/productosController.js

Adaptador HTTP del módulo: toma body/query/params/usuario, invoca servicios y construye JSON o PDF con su código.

**Exportaciones:** listar, categorias, obtener, crear, reemplazar, actualizar, eliminar, movimientos, stock.

**Depende de:** src/services/productosService.js.

**Entrada/uso:** src/routes/routesProductos.js.

### src/database/compraGamer.js

Normaliza recursos importados y fichas sin inventar datos ausentes; conserva origen.

**Exportaciones:** recursosCompraGamer, prepararCompraGamer.

**Depende de:** src/validators/validaciones.js; src/validators/especificaciones.js.

**Entrada/uso:** scripts/compragamer.js.

### src/database/crearBase.js

Crea la base configurada solo si no existe, desde una conexión de administración.

**Exportaciones:** crearBase.

**Depende de:** src/config/database.js.

**Entrada/uso:** scripts/database.js.

### src/database/importarJson.js

Valida y migra datos del recorrido JSON mediante una operación explícita transaccional.

**Exportaciones:** validarImportacion, importarJson.

**Depende de:** src/config/pool.js; src/validators/validaciones.js; src/utils/roles.js; src/repositories/postgres/catalogoSql.js; src/repositories/postgres/especificacionesSql.js.

**Entrada/uso:** src/database/sembrarCatalogo.js; scripts/database.js.

### src/database/migraciones.js

Ordena SQL, calcula checksum SHA-256, usa bloqueo asesor y registra archivos aplicados.

**Exportaciones:** migrar.

**Depende de:** src/config/pool.js.

**Entrada/uso:** scripts/compragamer.js; scripts/database.js; scripts/preparar-demo.js.

### src/database/respaldos.js

Ejecuta pg_dump/pg_restore sin clave en argumentos; restaura en una base nueva.

**Exportaciones:** crearRespaldo, restaurarRespaldo.

**Depende de:** src/config/database.js.

**Entrada/uso:** scripts/compragamer.js; scripts/respaldo.js.

### src/database/sembrarArmador.js

Carga repetible de componentes/fichas del armador desde armador.json.

**Exportaciones:** sembrarArmador.

**Depende de:** src/config/database.js; src/database/transaccion.js; src/validators/validaciones.js; src/repositories/postgres/especificacionesSql.js; src/repositories/postgres/catalogoSql.js; src/repositories/json/catalogoStore.js; src/repositories/json/store.js.

**Entrada/uso:** scripts/preparar-demo.js; scripts/seed-armador.js.

### src/database/sembrarCatalogo.js

Carga repetible de ejemplos generales desde productos.json, con validaciones.

**Exportaciones:** sembrarCatalogo.

**Depende de:** src/database/importarJson.js; src/database/transaccion.js; src/repositories/postgres/catalogoSql.js; src/repositories/json/catalogoStore.js; src/config/database.js; src/repositories/json/store.js.

**Entrada/uso:** scripts/preparar-demo.js; scripts/seed.js.

### src/database/transaccion.js

Obtiene cliente único y garantiza BEGIN, COMMIT/ROLLBACK y release.

**Exportaciones:** transaccion.

**Depende de:** src/config/pool.js.

**Entrada/uso:** src/database/sembrarArmador.js; src/database/sembrarCatalogo.js; src/repositories/armadosRepository.js; src/repositories/carritoRepository.js; src/repositories/pagosRepository.js; src/repositories/pedidosRepository.js; src/repositories/postgres/productosRepository.js; src/repositories/postgres/usuariosRepository.js; scripts/compragamer.js.

### src/gateway.js

Superficie mínima del túnel: firma/recepción de Webhooks y retorno estático. No monta catálogo ni auth.

**Depende de:** src/middlewares/seguridadHttp.js; src/config/servidorHttp.js; src/config/mercadopago.js; src/routes/routesWebhooks.js; src/middlewares/errorHandler.js; src/services/pedidosService.js; src/config/env.js; src/config/pool.js.

**Entrada/uso:** demo:gateway.

### src/integrations/mercadopago.js

Adaptador del SDK: verifica identidad test, crea/obtiene/busca orders y valida datos/URL/vigencia.

**Exportaciones:** referencia, esOrdenPrueba, verificarVendedor, importeProveedor, validarOrden, crearOrden, obtenerOrden, buscarOrdenes.

**Depende de:** src/config/mercadopago.js; src/utils/importes.js; src/utils/referenciaPago.js.

**Entrada/uso:** src/services/pagosService.js; src/validators/webhook.js.

### src/middlewares/authMiddleware.js

Verifica Bearer HS256, exp, sesión y usuario actual; incluye autenticación opcional.

**Exportaciones:** autenticarOpcional.

**Depende de:** src/config/env.js; src/utils/ApiError.js; src/services/usuariosService.js; src/services/sesionesService.js.

**Entrada/uso:** src/routes/routesAuth.js; src/routes/routesCarrito.js; src/routes/routesCategorias.js; src/routes/routesConfiguraciones.js; src/routes/routesPedidos.js; src/routes/routesProductos.js.

### src/middlewares/errorHandler.js

Último handler: convierte fallos esperados y cuerpos inválidos a JSON; oculta trazas internas.

**Depende de:** src/utils/ApiError.js.

**Entrada/uso:** src/app.js; src/gateway.js.

### src/middlewares/loginLimiter.js

Cuota de intentos fallidos compartida por login/cambio de contraseña; emite Retry-After.

**Depende de:** src/config/env.js; src/utils/ApiError.js.

**Entrada/uso:** src/routes/routesAuth.js.

### src/middlewares/pdfLimiter.js

Cuota de generación compartida entre cotización pública y comprobante privado.

**Depende de:** src/utils/ApiError.js.

**Entrada/uso:** src/routes/routesConfiguraciones.js; src/routes/routesPedidos.js.

### src/middlewares/registroLimiter.js

Limita creación de cuentas públicas para reducir abuso de bcrypt y almacenamiento.

**Depende de:** src/utils/ApiError.js.

**Entrada/uso:** src/routes/routesAuth.js.

### src/middlewares/rolesMiddleware.js

Exige admin a partir del usuario actual obtenido por el middleware de autenticación.

**Depende de:** src/utils/ApiError.js; src/utils/roles.js.

**Entrada/uso:** src/routes/routesCategorias.js; src/routes/routesProductos.js.

### src/middlewares/seguridadHttp.js

Cabeceras, Host, Origin/Fetch Metadata, contrato JSON, cuota general y logs acotados.

**Exportaciones:** cabecerasSeguras, protegerHost, protegerSolicitudApi, limiteApi, registrarSeguridad.

**Depende de:** src/utils/ApiError.js.

**Entrada/uso:** src/app.js; src/gateway.js.

### src/pdf/documento.js

Dibuja A4, logo/fuentes locales, filas, total, observaciones, saltos y pies; limita páginas/bytes.

**Exportaciones:** limpiarTexto, dineroPdf, fechaPdf, generarDocumento.

**Depende de:** src/utils/importes.js.

**Entrada/uso:** src/services/pdfService.js.

### src/repositories/armadosRepository.js

Persistencia propia SQL/JSON y límite de cien PCs por usuario con filtros de propietario.

**Depende de:** src/config/database.js; src/config/pool.js; src/database/transaccion.js; src/repositories/json/store.js; src/utils/ApiError.js.

**Entrada/uso:** src/services/armadosService.js.

### src/repositories/carritoRepository.js

Snapshot del carrito y modificación transaccional con bloqueo/versión por cuenta.

**Exportaciones:** obtenerCarrito, modificarCarrito.

**Depende de:** src/config/pool.js; src/database/transaccion.js; src/utils/ApiError.js.

**Entrada/uso:** src/services/carritoService.js.

### src/repositories/categoriasRepository.js

Selector de implementación SQL/JSON según STORAGE_DRIVER; exporta el contrato común que consumen los servicios.

**Depende de:** src/config/database.js; src/repositories/json/categoriasRepository.js; src/repositories/postgres/categoriasRepository.js.

**Entrada/uso:** src/services/categoriasService.js.

### src/repositories/configuracionesRepository.js

Selector de implementación SQL/JSON según STORAGE_DRIVER; exporta el contrato común que consumen los servicios.

**Depende de:** src/config/database.js; src/repositories/json/configuracionesRepository.js; src/repositories/postgres/configuracionesRepository.js.

**Entrada/uso:** src/services/carritoService.js; src/services/configuracionesService.js.

### src/repositories/json/catalogoStore.js

Helpers compartidos: categorías, metadatos, DTO público y unicidad SKU en JSON.

**Exportaciones:** productosStore, categoriasStore, categoriaPara, leerCatalogo, publico, comprobarSku.

**Depende de:** src/repositories/json/store.js; src/validators/consultaCatalogo.js; src/utils/errorDatos.js.

**Entrada/uso:** src/database/sembrarArmador.js; src/database/sembrarCatalogo.js; src/repositories/json/categoriasRepository.js; src/repositories/json/configuracionesRepository.js; src/repositories/json/productosRepository.js.

### src/repositories/json/categoriasRepository.js

Adaptador JSON del módulo: usa archivos privados, filtra datos y conserva el contrato del servicio; no replica SQL.

**Depende de:** src/repositories/json/catalogoStore.js; src/repositories/json/store.js; src/validators/consultaCatalogo.js; src/utils/errorDatos.js.

**Entrada/uso:** src/repositories/categoriasRepository.js.

### src/repositories/json/configuracionesRepository.js

Adaptador JSON del módulo: usa archivos privados, filtra datos y conserva el contrato del servicio; no replica SQL.

**Depende de:** src/repositories/json/catalogoStore.js; src/validators/consultaCatalogo.js.

**Entrada/uso:** src/repositories/configuracionesRepository.js.

### src/repositories/json/productosRepository.js

Adaptador JSON del módulo: usa archivos privados, filtra datos y conserva el contrato del servicio; no replica SQL.

**Depende de:** src/repositories/json/store.js; src/repositories/json/catalogoStore.js; src/validators/consultaCatalogo.js; src/utils/errorDatos.js.

**Entrada/uso:** src/repositories/productosRepository.js.

### src/repositories/json/store.js

Archivos privados, lectura de arrays y escritura temporal/rename. No ofrece transacción multiarquivo.

**Exportaciones:** archivoPrivado, crearStore, siguienteId.

**Entrada/uso:** src/database/sembrarArmador.js; src/database/sembrarCatalogo.js; src/repositories/armadosRepository.js; src/repositories/json/catalogoStore.js; src/repositories/json/categoriasRepository.js; src/repositories/json/productosRepository.js; src/repositories/json/usuariosRepository.js.

### src/repositories/json/usuariosRepository.js

Adaptador JSON del módulo: usa archivos privados, filtra datos y conserva el contrato del servicio; no replica SQL.

**Depende de:** src/repositories/json/store.js; src/validators/validaciones.js.

**Entrada/uso:** src/repositories/usuariosRepository.js.

### src/repositories/pagosRepository.js

Checkout único, pagos/transiciones/salida única y cola durable con leases/reintentos.

**Exportaciones:** contextoPedido, prepararCheckout, guardarCheckout, checkoutDesconocido, obtenerCheckout, marcarRevision, guardarPago, pedidoPorReferencia, registrarEvento, tomarEvento, completarEvento, reintentarEvento, recuperarTrabajos.

**Depende de:** src/config/pool.js; src/database/transaccion.js; src/repositories/pedidosRepository.js; src/utils/ApiError.js.

**Entrada/uso:** src/services/pagosService.js.

### src/repositories/pedidosRepository.js

Transacciones de creación/cancelación/vencimiento, snapshots, bloqueo de stock y reservas.

**Exportaciones:** obtenerPedido, listarPedidos, crearPedido, cancelarPedido, vencerPedidos.

**Depende de:** src/config/pool.js; src/database/transaccion.js; src/utils/importes.js; src/utils/revisionCarrito.js; src/repositories/postgres/disponibilidadSql.js; src/utils/ApiError.js; src/config/mercadopago.js.

**Entrada/uso:** src/repositories/pagosRepository.js; src/services/pagosService.js; src/services/pedidosService.js.

### src/repositories/postgres/catalogoSql.js

Columnas, normalización, resolución de categorías y mapeo de filas a DTO del catálogo.

**Exportaciones:** normalizarSql, resolverCategoria, columnasProducto, mapearProducto, mapearMovimiento.

**Depende de:** src/validators/consultaCatalogo.js; src/utils/errorDatos.js; src/repositories/postgres/especificacionesSql.js; src/repositories/postgres/disponibilidadSql.js.

**Entrada/uso:** src/database/importarJson.js; src/database/sembrarArmador.js; src/database/sembrarCatalogo.js; src/repositories/postgres/configuracionesRepository.js; src/repositories/postgres/productosRepository.js; scripts/compragamer.js.

### src/repositories/postgres/categoriasRepository.js

Adaptador PostgreSQL del módulo: consultas parametrizadas, filtros, mapeo y escrituras; aplica transacciones cuando corresponde.

**Depende de:** src/config/pool.js.

**Entrada/uso:** src/repositories/categoriasRepository.js.

### src/repositories/postgres/configuracionesRepository.js

Adaptador PostgreSQL del módulo: consultas parametrizadas, filtros, mapeo y escrituras; aplica transacciones cuando corresponde.

**Depende de:** src/config/pool.js; src/repositories/postgres/especificacionesSql.js; src/repositories/postgres/catalogoSql.js; src/repositories/postgres/disponibilidadSql.js.

**Entrada/uso:** src/repositories/configuracionesRepository.js.

### src/repositories/postgres/disponibilidadSql.js

Fragmentos propios de SQL para reservas activas y stock disponible.

**Exportaciones:** reservadoSql, disponibleSql.

**Entrada/uso:** src/repositories/pedidosRepository.js; src/repositories/postgres/catalogoSql.js; src/repositories/postgres/configuracionesRepository.js; src/repositories/postgres/productosRepository.js.

### src/repositories/postgres/especificacionesSql.js

Lectura/escritura de fichas técnicas: campos tipados y datos ampliados del componente.

**Exportaciones:** fichaSql, guardarFicha.

**Entrada/uso:** src/database/importarJson.js; src/database/sembrarArmador.js; src/repositories/postgres/catalogoSql.js; src/repositories/postgres/configuracionesRepository.js; src/repositories/postgres/productosRepository.js; scripts/compragamer.js.

### src/repositories/postgres/productosRepository.js

Adaptador PostgreSQL del módulo: consultas parametrizadas, filtros, mapeo y escrituras; aplica transacciones cuando corresponde.

**Depende de:** src/config/pool.js; src/database/transaccion.js; src/repositories/postgres/especificacionesSql.js; src/utils/errorDatos.js; src/repositories/postgres/disponibilidadSql.js; src/repositories/postgres/catalogoSql.js.

**Entrada/uso:** src/repositories/productosRepository.js.

### src/repositories/postgres/usuariosRepository.js

Adaptador PostgreSQL del módulo: consultas parametrizadas, filtros, mapeo y escrituras; aplica transacciones cuando corresponde.

**Depende de:** src/config/pool.js; src/database/transaccion.js.

**Entrada/uso:** src/repositories/usuariosRepository.js.

### src/repositories/productosRepository.js

Selector de implementación SQL/JSON según STORAGE_DRIVER; exporta el contrato común que consumen los servicios.

**Depende de:** src/config/database.js; src/repositories/json/productosRepository.js; src/repositories/postgres/productosRepository.js.

**Entrada/uso:** src/services/productosService.js.

### src/repositories/usuariosRepository.js

Selector de implementación SQL/JSON según STORAGE_DRIVER; exporta el contrato común que consumen los servicios.

**Depende de:** src/config/database.js; src/repositories/json/usuariosRepository.js; src/repositories/postgres/usuariosRepository.js.

**Entrada/uso:** src/services/authService.js; src/services/sesionesService.js; src/services/usuariosService.js.

### src/routes/routesAuth.js

Router HTTP del módulo: declara operaciones y ordena sesión/rol/limitadores antes del controlador; se monta desde app.js o gateway.

**Depende de:** src/controllers/authController.js; src/middlewares/authMiddleware.js; src/middlewares/loginLimiter.js; src/middlewares/registroLimiter.js.

**Entrada/uso:** src/app.js.

### src/routes/routesCarrito.js

Router HTTP del módulo: declara operaciones y ordena sesión/rol/limitadores antes del controlador; se monta desde app.js o gateway.

**Depende de:** src/middlewares/authMiddleware.js; src/controllers/carritoController.js; src/utils/ApiError.js.

**Entrada/uso:** src/app.js.

### src/routes/routesCategorias.js

Router HTTP del módulo: declara operaciones y ordena sesión/rol/limitadores antes del controlador; se monta desde app.js o gateway.

**Depende de:** src/controllers/categoriasController.js; src/middlewares/authMiddleware.js; src/middlewares/rolesMiddleware.js.

**Entrada/uso:** src/app.js.

### src/routes/routesConfiguraciones.js

Router HTTP del módulo: declara operaciones y ordena sesión/rol/limitadores antes del controlador; se monta desde app.js o gateway.

**Depende de:** src/controllers/configuracionesController.js; src/middlewares/authMiddleware.js; src/controllers/pdfController.js; src/middlewares/pdfLimiter.js.

**Entrada/uso:** src/app.js.

### src/routes/routesDocs.js

Router HTTP del módulo: declara operaciones y ordena sesión/rol/limitadores antes del controlador; se monta desde app.js o gateway.

**Entrada/uso:** src/app.js.

### src/routes/routesPedidos.js

Router HTTP del módulo: declara operaciones y ordena sesión/rol/limitadores antes del controlador; se monta desde app.js o gateway.

**Depende de:** src/middlewares/authMiddleware.js; src/utils/ApiError.js; src/controllers/pedidosController.js; src/controllers/pagosController.js; src/controllers/pdfController.js; src/middlewares/pdfLimiter.js.

**Entrada/uso:** src/app.js.

### src/routes/routesProductos.js

Router HTTP del módulo: declara operaciones y ordena sesión/rol/limitadores antes del controlador; se monta desde app.js o gateway.

**Depende de:** src/controllers/productosController.js; src/middlewares/authMiddleware.js; src/middlewares/rolesMiddleware.js.

**Entrada/uso:** src/app.js.

### src/routes/routesWebhooks.js

Router HTTP del módulo: declara operaciones y ordena sesión/rol/limitadores antes del controlador; se monta desde app.js o gateway.

**Depende de:** src/controllers/pagosController.js; src/utils/ApiError.js.

**Entrada/uso:** src/app.js; src/gateway.js.

### src/server.js

Punto de entrada: verifica almacenamiento, abre HTTP loopback y arranca/detiene vencimientos y worker de pagos.

**Depende de:** src/app.js; src/config/env.js; src/config/database.js; src/config/pool.js; src/services/pedidosService.js; src/services/pagosService.js; src/config/servidorHttp.js.

**Entrada/uso:** npm start / dev / demo:start.

### src/services/armadosService.js

Casos de uso de PCs privadas: propiedad, nombre, selección y cotización actual/histórica.

**Exportaciones:** listarArmados, obtenerArmado, guardarArmado, eliminarArmado.

**Depende de:** src/repositories/armadosRepository.js; src/services/configuracionesService.js; src/validators/validaciones.js; src/utils/ApiError.js.

**Entrada/uso:** src/controllers/configuracionesController.js.

### src/services/authService.js

Registro bcrypt, login JWT/sesión y cambio de contraseña con revocación de todas las sesiones.

**Exportaciones:** registrarUsuario, iniciarSesion, cambiarPassword.

**Depende de:** src/config/env.js; src/repositories/usuariosRepository.js; src/validators/validaciones.js; src/utils/roles.js; src/utils/ApiError.js; src/services/usuariosService.js; src/services/sesionesService.js; src/validators/validaciones.js.

**Entrada/uso:** src/controllers/authController.js.

### src/services/carritoService.js

Cotiza IDs/cantidades y coordina cambios de carrito con límites, versión y disponibilidad.

**Exportaciones:** cotizarItems, cotizarCarrito, listarCarrito, cambiarCarrito.

**Depende de:** src/repositories/configuracionesRepository.js; src/repositories/carritoRepository.js; src/config/database.js; src/config/entorno.js; src/utils/importes.js; src/validators/carrito.js; src/utils/ApiError.js; src/utils/revisionCarrito.js.

**Entrada/uso:** src/controllers/carritoController.js.

### src/services/categoriasService.js

Valida nombres y coordina listar/crear/renombrar categorías.

**Exportaciones:** listarCategorias, crearCategoria, actualizarCategoria.

**Depende de:** src/repositories/categoriasRepository.js; src/validators/validaciones.js; src/services/erroresCatalogo.js; src/utils/ApiError.js.

**Entrada/uso:** src/controllers/categoriasController.js; src/services/productosService.js.

### src/services/compatibilidadPc.js

Motor de reglas puras del armador; produce errores, pendientes, advertencias y estimaciones sin hacer HTTP.

**Exportaciones:** comprobarPc.

**Entrada/uso:** src/services/configuracionesService.js.

### src/services/configuracionesService.js

Reúne selección actual, valida fichas, calcula centavos, stock y cooler incluido, y coordina comprobarPc.

**Exportaciones:** listarOpciones, validarConfiguracion.

**Depende de:** src/repositories/configuracionesRepository.js; src/validators/especificaciones.js; src/services/compatibilidadPc.js; src/utils/importes.js; src/utils/ApiError.js.

**Entrada/uso:** src/controllers/configuracionesController.js; src/services/armadosService.js; src/services/pdfService.js.

### src/services/erroresCatalogo.js

Frontera de errores del dominio catálogo hacia ApiError legible, sin filtrar SQL interno.

**Exportaciones:** operacionCatalogo.

**Depende de:** src/utils/ApiError.js.

**Entrada/uso:** src/services/categoriasService.js; src/services/productosService.js.

### src/services/pagosService.js

Coordina checkout, conciliación, validación de acreditación, recepción y worker; no confía en URL de retorno.

**Exportaciones:** checkout, procesarOrden, conciliar, recibirWebhook, procesarEventos, iniciarProcesamientoPagos.

**Depende de:** src/config/mercadopago.js; src/services/pedidosService.js; src/validators/validaciones.js; src/validators/pedidos.js; src/integrations/mercadopago.js; src/repositories/pagosRepository.js; src/repositories/pedidosRepository.js; src/utils/importes.js; src/validators/webhook.js; src/utils/referenciaPago.js; src/utils/ApiError.js.

**Entrada/uso:** src/controllers/pagosController.js; src/server.js.

### src/services/pdfService.js

Prepara documentos desde cotización o pedido propio confirmado; comprueba importes históricos.

**Exportaciones:** cotizacionPdf, pedidoPdf.

**Depende de:** src/services/configuracionesService.js; src/services/pedidosService.js; src/pdf/documento.js; src/utils/importes.js; src/utils/ApiError.js.

**Entrada/uso:** src/controllers/pdfController.js.

### src/services/pedidosService.js

Exige demo SQL, valida confirmar/cancelar/listar y ejecuta recuperación periódica de vencimientos.

**Exportaciones:** exigirDemo, crear, listar, obtener, cancelar, iniciarVencimientos.

**Depende de:** src/repositories/pedidosRepository.js; src/config/entorno.js; src/config/database.js; src/validators/pedidos.js; src/validators/validaciones.js; src/validators/consultaCatalogo.js; src/utils/productos.js; src/utils/ApiError.js.

**Entrada/uso:** src/controllers/pedidosController.js; src/gateway.js; src/server.js; src/services/pagosService.js; src/services/pdfService.js.

### src/services/productosService.js

Valida catálogo/CRUD/inventario, permisos de inactivos y traduce conflictos de datos.

**Exportaciones:** listarProductos, listarCategorias, obtenerProducto, crearProducto, reemplazarProducto, actualizarProducto, eliminarProducto, moverStock, listarMovimientos.

**Depende de:** src/repositories/productosRepository.js; src/validators/validaciones.js; src/validators/consultaCatalogo.js; src/utils/productos.js; src/services/erroresCatalogo.js; src/services/categoriasService.js; src/utils/ApiError.js.

**Entrada/uso:** src/controllers/productosController.js.

### src/services/sesionesService.js

Hash SHA-256 de jti y operaciones de validez/revocación. No guarda un JWT completo.

**Exportaciones:** hashSesion, sesionValida, cerrarSesion.

**Depende de:** src/repositories/usuariosRepository.js.

**Entrada/uso:** src/controllers/authController.js; src/middlewares/authMiddleware.js; src/services/authService.js.

### src/services/usuariosService.js

DTO público del usuario y cambio de rol por tarea administrativa; no expone password/hash.

**Exportaciones:** usuarioPublico, obtenerUsuarioActual, cambiarRol.

**Depende de:** src/repositories/usuariosRepository.js; src/utils/roles.js; src/validators/validaciones.js; src/utils/ApiError.js.

**Entrada/uso:** src/middlewares/authMiddleware.js; src/services/authService.js; scripts/cambiar-rol.js.

### src/utils/ApiError.js

Clase de error esperado con statusCode, message y details opcionales.

**Entrada/uso:** src/app.js; src/controllers/carritoController.js; src/controllers/configuracionesController.js; src/controllers/pdfController.js; src/controllers/pedidosController.js; src/middlewares/authMiddleware.js; src/middlewares/errorHandler.js; src/middlewares/loginLimiter.js; src/middlewares/pdfLimiter.js; src/middlewares/registroLimiter.js; src/middlewares/rolesMiddleware.js; src/middlewares/seguridadHttp.js; src/repositories/armadosRepository.js; src/repositories/carritoRepository.js; src/repositories/pagosRepository.js; src/repositories/pedidosRepository.js; src/routes/routesCarrito.js; src/routes/routesPedidos.js; src/routes/routesWebhooks.js; src/services/armadosService.js; src/services/authService.js; src/services/carritoService.js; src/services/categoriasService.js; src/services/configuracionesService.js; src/services/erroresCatalogo.js; src/services/pagosService.js; src/services/pdfService.js; src/services/pedidosService.js; src/services/productosService.js; src/services/usuariosService.js; src/validators/carrito.js; src/validators/consultaCatalogo.js; src/validators/especificaciones.js; src/validators/pedidos.js; src/validators/validaciones.js; src/validators/webhook.js.

### src/utils/checkoutUrl.js

Lista de orígenes/rutas oficiales de checkout; rechaza HTTP, credenciales, puertos extra y hosts parecidos.

**Exportaciones:** checkoutUrl.

**Entrada/uso:** src/config/mercadopago.js.

### src/utils/errorDatos.js

Construye errores internos de persistencia identificados por códigos constantes.

**Exportaciones:** errorDatos.

**Entrada/uso:** src/repositories/json/catalogoStore.js; src/repositories/json/categoriasRepository.js; src/repositories/json/productosRepository.js; src/repositories/postgres/catalogoSql.js; src/repositories/postgres/productosRepository.js.

### src/utils/importes.js

Conversión exacta a centavos BigInt y representación decimal para JSON/SQL/proveedor.

**Exportaciones:** aCentavos, importe.

**Entrada/uso:** src/integrations/mercadopago.js; src/pdf/documento.js; src/repositories/pedidosRepository.js; src/services/carritoService.js; src/services/configuracionesService.js; src/services/pagosService.js; src/services/pdfService.js; src/utils/revisionCarrito.js.

### src/utils/productos.js

Imágenes locales permitidas, generación de SKU y metadatos comunes de paginación.

**Exportaciones:** IMAGENES, generarSku, paginar.

**Entrada/uso:** src/services/pedidosService.js; src/services/productosService.js; src/validators/validaciones.js.

### src/utils/referenciaPago.js

Formato estricto de referencia externa geb-demo-UUID y extracción segura del UUID.

**Exportaciones:** referenciaPago, extraerReferenciaPago.

**Entrada/uso:** src/integrations/mercadopago.js; src/services/pagosService.js.

### src/utils/revisionCarrito.js

HMAC de la revisión de selección/precios, independiente de JWT y firma MP.

**Exportaciones:** revisionCarrito.

**Depende de:** src/config/env.js; src/utils/importes.js.

**Entrada/uso:** src/repositories/pedidosRepository.js; src/services/carritoService.js.

### src/utils/roles.js

Constantes de rol y lectura normalizada de permisos.

**Exportaciones:** ROLES, obtenerRol.

**Entrada/uso:** src/database/importarJson.js; src/middlewares/rolesMiddleware.js; src/services/authService.js; src/services/usuariosService.js.

### src/validators/camposComponentes.js

Catálogo declarativo de campos técnicos compartido con el editor del frontend.

**Exportaciones:** camposComponentes.

**Entrada/uso:** src/validators/especificaciones.js.

### src/validators/carrito.js

Objetos, versión, cantidades y consolidación/límites de líneas de carrito.

**Exportaciones:** MAX_PRODUCTOS, MAX_CANTIDAD, objetoCarrito, versionCarrito, itemCarrito, itemsCarrito.

**Depende de:** src/utils/ApiError.js.

**Entrada/uso:** src/controllers/carritoController.js; src/services/carritoService.js; src/validators/pedidos.js.

### src/validators/consultaCatalogo.js

Filtros, orden permitido, precios/paginación y normalización textual.

**Exportaciones:** normalizarTexto, validarConsultaCatalogo, validarPaginaMovimientos.

**Depende de:** src/utils/ApiError.js.

**Entrada/uso:** src/repositories/json/catalogoStore.js; src/repositories/json/categoriasRepository.js; src/repositories/json/configuracionesRepository.js; src/repositories/json/productosRepository.js; src/repositories/postgres/catalogoSql.js; src/services/pedidosService.js; src/services/productosService.js.

### src/validators/especificaciones.js

Campos/coherencia de fichas y selección de PC; rechaza opciones/IDs incompatibles con el contrato.

**Exportaciones:** validarEspecificaciones, camposSeleccion, validarSeleccion.

**Depende de:** src/utils/ApiError.js; src/validators/camposComponentes.js.

**Entrada/uso:** src/database/compraGamer.js; src/services/configuracionesService.js; src/validators/validaciones.js.

### src/validators/pedidos.js

Versión, revisión HMAC y UUID v4 al confirmar; cuerpo vacío al cancelar/conciliar.

**Exportaciones:** crearPedidoEntrada, cancelarPedidoEntrada.

**Depende de:** src/validators/carrito.js; src/utils/ApiError.js.

**Entrada/uso:** src/services/pagosService.js; src/services/pedidosService.js.

### src/validators/validaciones.js

Cuerpos de productos/categorías/movimientos/auth, IDs y campos permitidos.

**Exportaciones:** validarId, validarProducto, validarCategoria, validarMovimiento, validarCambioPassword, normalizarEmail, validarCredenciales.

**Depende de:** src/utils/ApiError.js; src/utils/productos.js; src/validators/especificaciones.js.

**Entrada/uso:** src/controllers/carritoController.js; src/database/compraGamer.js; src/database/importarJson.js; src/database/sembrarArmador.js; src/repositories/json/usuariosRepository.js; src/services/armadosService.js; src/services/authService.js; src/services/authService.js; src/services/categoriasService.js; src/services/pagosService.js; src/services/pedidosService.js; src/services/productosService.js; src/services/usuariosService.js; scripts/compragamer.js.

### src/validators/webhook.js

HMAC/timestamp, ID canónico y consistencia de recurso/vendedor/entorno; devuelve clave deduplicable.

**Exportaciones:** validarWebhook.

**Depende de:** src/config/mercadopago.js; src/utils/ApiError.js; src/integrations/mercadopago.js.

**Entrada/uso:** src/services/pagosService.js.

### scripts/cambiar-rol.js

CLI administrativo para promover/degradar cuenta existente; no endpoint público de roles.

**Depende de:** src/services/usuariosService.js; src/config/pool.js.

**Entrada/uso:** comando npm/CLI; ver package.json.

### scripts/compragamer.js

Descarga/normaliza antes de reemplazar catálogo; coordina validación, archivo y origen.

**Depende de:** src/database/compraGamer.js; src/validators/validaciones.js; src/database/respaldos.js; src/database/migraciones.js; src/database/transaccion.js; src/repositories/postgres/catalogoSql.js; src/repositories/postgres/especificacionesSql.js; src/config/pool.js; src/config/database.js.

**Entrada/uso:** comando npm/CLI; ver package.json.

### scripts/database.js

Despacha create/check/migrate/import-json, informa errores de operación y cierra el pool.

**Depende de:** src/config/pool.js; src/database/migraciones.js; src/database/importarJson.js; src/database/crearBase.js.

**Entrada/uso:** comando npm/CLI; ver package.json.

### scripts/preparar-demo.js

Crea y marca base demo aislada, rol limitado, entorno privado y datos ficticios iniciales.

**Depende de:** src/config/database.js; src/config/pool.js; src/database/migraciones.js; src/database/sembrarCatalogo.js; src/database/sembrarArmador.js.

**Entrada/uso:** comando npm/CLI; ver package.json.

### scripts/respaldo.js

CLI de backup/restore con argumento --file y validaciones de destino.

**Depende de:** src/database/respaldos.js.

**Entrada/uso:** comando npm/CLI; ver package.json.

### scripts/seed-armador.js

Entrada CLI de componentes y fichas ilustrativas.

**Depende de:** src/database/sembrarArmador.js; src/config/pool.js.

**Entrada/uso:** comando npm/CLI; ver package.json.

### scripts/seed.js

Entrada CLI de la semilla general; carga la configuración local.

**Depende de:** src/database/sembrarCatalogo.js; src/config/pool.js.

**Entrada/uso:** comando npm/CLI; ver package.json.

### public/api-docs/docs.js

Inicializa Swagger UI con contrato local, sin validador remoto ni autorización persistente.

**Entrada/uso:** carga del HTML o del módulo de pantalla.

### public/catalogo/api.js

Fetch JSON/PDF con timeout, Bearer cuando corresponde y errores uniformes.

**Exportaciones:** solicitar, solicitarPdf.

**Entrada/uso:** public/catalogo/app.js; public/catalogo/armador.js; public/catalogo/carrito.js; public/catalogo/gestion.js; public/catalogo/pedidos.js.

### public/catalogo/app.js

Orquesta catálogo, filtros, autenticación, edición de productos y módulos de pantallas.

**Depende de:** public/catalogo/api.js; public/catalogo/ui.js; public/catalogo/gestion.js; public/catalogo/armador.js; public/catalogo/carrito.js; public/catalogo/pedidos.js; public/catalogo/fichas.js.

**Entrada/uso:** carga del HTML o del módulo de pantalla.

### public/catalogo/armador.js

Estado y acciones de selección, validación, PCs privadas, carrito, impresión y descarga.

**Exportaciones:** iniciarArmador.

**Depende de:** public/catalogo/api.js; public/catalogo/pdf.js; public/catalogo/ui.js; public/catalogo/armadorVista.js; public/catalogo/plataformaPc.js.

**Entrada/uso:** public/catalogo/app.js.

### public/catalogo/armadorVista.js

Navegación visual por pasos, tarjetas, búsqueda/orden y resumen responsive.

**Exportaciones:** iniciarVistaArmador.

**Depende de:** public/catalogo/ui.js; public/catalogo/fichas.js.

**Entrada/uso:** public/catalogo/armador.js.

### public/catalogo/carrito.js

Borrador visitante, sincronización privada, cantidades/versiones y presentación de carrito.

**Exportaciones:** iniciarCarrito.

**Depende de:** public/catalogo/api.js; public/catalogo/ui.js.

**Entrada/uso:** public/catalogo/app.js.

### public/catalogo/fichas.js

Editor declarativo de fichas, carga/lectura de campos y presentación de detalle.

**Exportaciones:** camposFicha, iniciarEditorFichas, cambiarTipoFicha, cargarFicha, leerFicha, resumenFicha, detalleFicha.

**Depende de:** public/catalogo/ui.js; public/catalogo/campos-componentes.js.

**Entrada/uso:** public/catalogo/app.js; public/catalogo/armadorVista.js.

### public/catalogo/gestion.js

Pantallas administrativas de categorías e inventario, formularios e historial.

**Exportaciones:** iniciarGestion.

**Depende de:** public/catalogo/api.js; public/catalogo/ui.js.

**Entrada/uso:** public/catalogo/app.js.

### public/catalogo/pdf.js

Descarga blob mediante URL temporal y liberación posterior; no contiene JWT en el enlace.

**Exportaciones:** guardarPdf.

**Entrada/uso:** public/catalogo/armador.js; public/catalogo/pedidos.js.

### public/catalogo/pedidos.js

Revisión/confirmación, Mis pedidos, cancelación, checkout/conciliación y comprobante.

**Exportaciones:** iniciarPedidos.

**Depende de:** public/catalogo/api.js; public/catalogo/pdf.js; public/catalogo/ui.js; public/catalogo/checkout-url.js.

**Entrada/uso:** public/catalogo/app.js.

### public/catalogo/plataformaPc.js

Filtro visual DDR4/DDR5 según fichas; la API vuelve a comprobarlo.

**Exportaciones:** admitePlataforma.

**Entrada/uso:** public/catalogo/armador.js.

### public/catalogo/ui.js

Escape HTML, formato de precios, imágenes permitidas, tarjetas/filas y estados vacíos.

**Exportaciones:** escapar, precio, categoria, imagenesLocales, imagenProducto, imagenUrlProducto, notaOrigen, saldoStock, tarjeta, fila, estadoVacio.

**Entrada/uso:** public/catalogo/app.js; public/catalogo/armador.js; public/catalogo/armadorVista.js; public/catalogo/carrito.js; public/catalogo/fichas.js; public/catalogo/gestion.js; public/catalogo/pedidos.js.

### Raíz y carpetas privadas

| Archivo/carpeta | Responsabilidad |
| --- | --- |
| package.json | Scripts, dependencias, ES Modules, Node 24 y paquete privado |
| package-lock.json | Árbol exacto de dependencias para npm ci |
| .gitignore | Excluye entornos, datos, backups, dependencias y temporales |
| .gitattributes | Conserva PDF, fuentes e imágenes como binarios en Git, sin alterar sus saltos de línea |
| README.md | Entrada a instalación, funciones, URLs y guías actuales |
| .env / .env.demo | Secretos locales, nunca parte de la entrega |
| .env.example / .env.demo.example | Campos públicos sin valores privados |
| .git | Historial y referencias de Git; no es código de la app |
| node_modules | Dependencias instaladas; se reconstruye con npm ci |
| .local-data | JSON privados, contextos/logs/herramientas locales; ignorado |
| .backups | Dumps privados, ignorados |
| tmp/pdfs | Construcción/render temporal de documentos, ignorado |
| output/pdf | Manual, defensa y ejemplos de documentos finales |

### Datos, recursos y documentación

| Archivo | Función |
| --- | --- |
| src/data/productos.json | Fuente histórica del recorrido del curso; los datos privados en uso se almacenan aparte y no se publican aquí. |
| src/data/usuarios.json | Fuente histórica del recorrido del curso; los datos privados en uso se almacenan aparte y no se publican aquí. |
| src/pdf/assets/Manrope-Bold.ttf | Fuente local para navegador o PDF; mantiene tipografía sin CDN. |
| src/pdf/assets/Manrope-Regular.ttf | Fuente local para navegador o PDF; mantiene tipografía sin CDN. |
| src/pdf/assets/OFL-Manrope.txt | Licencia de tipografía distribuida; conservar sus condiciones. |
| src/pdf/assets/README.md | Procedencia y uso de recursos locales. |
| database/migrations/001_initial.sql | Evolución SQL 001; crea productos, usuarios. Se conserva aplicada sin modificar. |
| database/migrations/002_catalogo_indices.sql | Evolución SQL 002; adapta restricciones, índices o datos del esquema. Se conserva aplicada sin modificar. |
| database/migrations/003_productos_inventario.sql | Evolución SQL 003; crea categorias, movimientos_stock. Se conserva aplicada sin modificar. |
| database/migrations/004_sesiones.sql | Evolución SQL 004; crea sesiones. Se conserva aplicada sin modificar. |
| database/migrations/005_armador_pc.sql | Evolución SQL 005; crea componentes_pc. Se conserva aplicada sin modificar. |
| database/migrations/006_armador_ampliado.sql | Evolución SQL 006; crea configuraciones_guardadas. Se conserva aplicada sin modificar. |
| database/migrations/007_catalogo_importado.sql | Evolución SQL 007; adapta restricciones, índices o datos del esquema. Se conserva aplicada sin modificar. |
| database/migrations/008_archivo_catalogos.sql | Evolución SQL 008; crea catalogos_anteriores. Se conserva aplicada sin modificar. |
| database/migrations/009_carrito.sql | Evolución SQL 009; crea carritos, carrito_items. Se conserva aplicada sin modificar. |
| database/migrations/010_pedidos_reservas.sql | Evolución SQL 010; crea pedidos, pedido_items, reservas_stock. Se conserva aplicada sin modificar. |
| database/migrations/011_pagos_demo.sql | Evolución SQL 011; crea checkouts, pagos, webhook_eventos. Se conserva aplicada sin modificar. |
| database/migrations/012_checkout_orders.sql | Evolución SQL 012; adapta restricciones, índices o datos del esquema. Se conserva aplicada sin modificar. |
| database/seeds/armador.json | Productos y fichas ilustrativos del armador; no usuarios. |
| database/seeds/productos.json | Ejemplos generales de informática/electrónica; no inventario comercial vigente. |
| public/api-docs/docs.css | Estilos de la interfaz, impresión o documentación correspondiente. |
| public/api-docs/index.html | Documento contenedor del explorador Swagger local. |
| public/api-docs/openapi.json | Contrato de 42 operaciones: parámetros, cuerpos, esquemas, seguridad y respuestas. |
| public/catalogo/armador.css | Layout de pasos, tarjetas y resumen móvil sin desborde horizontal. |
| public/catalogo/assets/almacenamiento.svg | Ilustración vectorial local de producto/categoría; representa visualmente, no valida reglas. |
| public/catalogo/assets/arduino.svg | Ilustración vectorial local de producto/categoría; representa visualmente, no valida reglas. |
| public/catalogo/assets/auriculares.svg | Ilustración vectorial local de producto/categoría; representa visualmente, no valida reglas. |
| public/catalogo/assets/branding/favicon-geb.png | Recurso de marca GEB aportado por el propietario. |
| public/catalogo/assets/cables.svg | Ilustración vectorial local de producto/categoría; representa visualmente, no valida reglas. |
| public/catalogo/assets/conectividad.svg | Ilustración vectorial local de producto/categoría; representa visualmente, no valida reglas. |
| public/catalogo/assets/esp32.svg | Ilustración vectorial local de producto/categoría; representa visualmente, no valida reglas. |
| public/catalogo/assets/fonts/LICENSE.txt | Licencia de tipografía distribuida; conservar sus condiciones. |
| public/catalogo/assets/fonts/manrope-latin.woff2 | Fuente local para navegador o PDF; mantiene tipografía sin CDN. |
| public/catalogo/assets/fuente.svg | Ilustración vectorial local de producto/categoría; representa visualmente, no valida reglas. |
| public/catalogo/assets/gabinete.svg | Ilustración vectorial local de producto/categoría; representa visualmente, no valida reglas. |
| public/catalogo/assets/grafica.svg | Ilustración vectorial local de producto/categoría; representa visualmente, no valida reglas. |
| public/catalogo/assets/hero.svg | Ilustración vectorial local de producto/categoría; representa visualmente, no valida reglas. |
| public/catalogo/assets/memoria.svg | Ilustración vectorial local de producto/categoría; representa visualmente, no valida reglas. |
| public/catalogo/assets/monitor.svg | Ilustración vectorial local de producto/categoría; representa visualmente, no valida reglas. |
| public/catalogo/assets/motherboard.svg | Ilustración vectorial local de producto/categoría; representa visualmente, no valida reglas. |
| public/catalogo/assets/mouse.svg | Ilustración vectorial local de producto/categoría; representa visualmente, no valida reglas. |
| public/catalogo/assets/multimetro.svg | Ilustración vectorial local de producto/categoría; representa visualmente, no valida reglas. |
| public/catalogo/assets/pantalla.svg | Ilustración vectorial local de producto/categoría; representa visualmente, no valida reglas. |
| public/catalogo/assets/procesador.svg | Ilustración vectorial local de producto/categoría; representa visualmente, no valida reglas. |
| public/catalogo/assets/protoboard.svg | Ilustración vectorial local de producto/categoría; representa visualmente, no valida reglas. |
| public/catalogo/assets/rele.svg | Ilustración vectorial local de producto/categoría; representa visualmente, no valida reglas. |
| public/catalogo/assets/sensor.svg | Ilustración vectorial local de producto/categoría; representa visualmente, no valida reglas. |
| public/catalogo/assets/soldador.svg | Ilustración vectorial local de producto/categoría; representa visualmente, no valida reglas. |
| public/catalogo/assets/teclado-compacto.svg | Ilustración vectorial local de producto/categoría; representa visualmente, no valida reglas. |
| public/catalogo/assets/teclado.svg | Ilustración vectorial local de producto/categoría; representa visualmente, no valida reglas. |
| public/catalogo/carrito.css | Estilo responsive del carrito y controles de cantidades. |
| public/catalogo/index.html | Estructura semántica de catálogo, formularios, diálogos y pantallas de la aplicación. |
| public/catalogo/pedidos.css | Estilo responsive de revisión, reservas y comprobantes. |
| public/catalogo/styles.css | Estilos de la interfaz, impresión o documentación correspondiente. |
| postman/geb-hardware.postman_collection.json | Colección de solicitudes manuales; sin scripts ni aserciones. |
| postman/geb-hardware.postman_environment.example.json | Entorno público de ejemplo: variables sin credenciales reales. |
| docs/armador-ampliado.md | Guía de armador ampliado; consultar README para el recorrido vigente. |
| docs/arquitectura.md | Guía de arquitectura; consultar README para el recorrido vigente. |
| docs/carrito-demo.md | Guía de carrito demo; consultar README para el recorrido vigente. |
| docs/defensa-proyecto.md | Guía de defensa proyecto; consultar README para el recorrido vigente. |
| docs/diseno-armador.md | Guía de diseno armador; consultar README para el recorrido vigente. |
| docs/endpoints.md | Guía de endpoints; consultar README para el recorrido vigente. |
| docs/guia-proyecto.md | Guía de guia proyecto; consultar README para el recorrido vigente. |
| docs/historial-desarrollo.md | Guía de historial desarrollo; consultar README para el recorrido vigente. |
| docs/importacion-compragamer.md | Guía de importacion compragamer; consultar README para el recorrido vigente. |
| docs/limpieza.md | Guía de limpieza; consultar README para el recorrido vigente. |
| docs/pagos-mercadopago.md | Guía de pagos mercadopago; consultar README para el recorrido vigente. |
| docs/pdf-profesional.md | Guía de pdf profesional; consultar README para el recorrido vigente. |
| docs/pedidos-reservas.md | Guía de pedidos reservas; consultar README para el recorrido vigente. |
| docs/plan-carrito-pagos-pdf-seguridad.md | Guía de plan carrito pagos pdf seguridad; consultar README para el recorrido vigente. |
| docs/presentacion.md | Guía de presentacion; consultar README para el recorrido vigente. |
| docs/previews/armador-mobile-ddr5.png | Captura histórica/ilustrativa de interfaz; puede diferir del inventario actual. |
| docs/previews/geb-armador-escritorio.jpg | Captura histórica/ilustrativa de interfaz; puede diferir del inventario actual. |
| docs/previews/geb-hardware-catalogo.jpg | Captura histórica/ilustrativa de interfaz; puede diferir del inventario actual. |
| docs/seguridad-owasp.md | Guía de seguridad owasp; consultar README para el recorrido vigente. |
| docs/entrega-final.md | Guía de entrega final; consultar README para el recorrido vigente. |


## 14. Evidencia, estudio y límites

Se comprobaron permisos entre cuentas, JWT/roles/sesiones, SQL, cuotas/formatos, concurrencia, idempotencia y recuperación con fixtures retiradas. El SDK interceptado permite reproducir errores, pero no se presenta como proveedor real.

El pedido 46 sí acreditó $4.500 ficticios externamente: Webhook auténtico 200, evento 20, confirmación automática, reserva consumida y una salida de una unidad. Stock de nueve a ocho, sin otro descuento al descargar PDF. El 45 quedó en procesamiento y venció localmente sin salida. La evidencia de intentos posteriores está en pagos-mercadopago.md; no se inventa un rechazo para cerrar una lista.

Para producción faltarían recuperación de cuenta, infraestructura HTTPS/proxy definitiva, límites compartidos, observabilidad/retención y reglas comerciales/legales. Esas tareas no se declaran implementadas ni obligan a cambiar tecnología para aprobar el curso.

Para estudiar: dibujar capas, seguir catálogo/login, explicar stock/reservas, versiones/idempotencia y finalmente pagos/PDF. Reproducir una solicitud de cada módulo en Postman. Identificar quién valida, quién decide y quién guarda. La guía de defensa trae preguntas y ejercicios; no memorizar términos sin relacionarlos con un archivo real.

## 15. Fuentes y referencias

- Node 24 y ES Modules: https://nodejs.org/download/release/latest-v24.x/docs/api/esm.html
- Express 5 y errores: https://expressjs.com/en/5x/guide/error-handling/
- PostgreSQL y bloqueos: https://www.postgresql.org/docs/current/explicit-locking.html
- JWT: https://www.rfc-editor.org/rfc/rfc7519
- OWASP ASVS: https://owasp.org/www-project-application-security-verification-standard/
- Checkout Pro Orders: https://www.mercadopago.com.ar/developers/es/docs/checkout-pro-orders/overview
- Pruebas de tarjeta: https://www.mercadopago.com.ar/developers/es/docs/checkout-pro-orders/integration-test/test-purchase-with-card?scope=prod
- PDFKit: https://pdfkit.org/ ; licencia de Manrope en src/pdf/assets/OFL-Manrope.txt.

Las fuentes explican tecnologías; los límites concretos de GEB están en código/contrato y sus guías. Los enlaces se consultaron para esta edición. Nunca se incluyen valores privados de configuración.
