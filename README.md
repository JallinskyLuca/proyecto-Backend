# GEB Hardware

Catálogo de informática y electrónica con API REST, administración de productos e inventario y un armador básico de PC. Proyecto educativo desarrollado a partir del curso de backend, con una interfaz para probar los casos de uso.

**Node.js 24 · Express 5 · PostgreSQL · JavaScript · JWT · OpenAPI · Postman**

**Documentación completa:** [manual técnico en PDF](output/pdf/GEB-Hardware-Manual-del-Proyecto.pdf), [guía de defensa en PDF](output/pdf/GEB-Hardware-Guia-de-Defensa.pdf), [manual de cada archivo](docs/guia-proyecto.md), [42 endpoints explicados](docs/endpoints.md) y [74 preguntas para estudiar](docs/defensa-proyecto.md). Edición integral del 02/12/2026.

El [cierre de entrega](docs/entrega-final.md) reúne comprobaciones, material para presentar y el escenario externo que queda pendiente.

![Catálogo GEB Hardware](docs/previews/geb-hardware-catalogo.jpg)

## Qué permite demostrar

- **Catálogo:** búsqueda por palabras, filtros de categoría/precio, orden y paginación desde la API.
- **Productos y categorías:** metadatos, SKU único, relaciones SQL y desactivación reversible.
- **Inventario:** entradas/salidas con motivo, usuario e historial. Transacciones y bloqueo de filas para evitar stock negativo ante operaciones concurrentes.
- **Autenticación:** registro, login, roles, límite de intentos, cierre de sesión revocable y cambio de contraseña que cierra todas las sesiones.
- **Armador de PC:** CPU, motherboard, RAM, gráfica, almacenamiento, fuente, gabinete y refrigeración. Contempla el cooler incluido por presentación, distingue datos faltantes de conflictos y cotiza en centavos exactos.
- **Mis PCs:** guardar, recuperar, editar, duplicar y comparar configuraciones propias, con referencia original y precios actuales. Presupuesto y ejemplos ficticios.
- **PDF profesional GEB:** descargar cotización del armador con logo, precios actuales, cooler incluido y compatibilidad; comprobante privado de pedidos demo confirmados con precios históricos. Tablas, totales y paginación propios; se conserva Imprimir. [Uso, archivos y comprobaciones](docs/pdf-profesional.md).
- **Carrito:** agregar desde catálogo o armador, cambiar cantidades y conservar una selección visitante o un carrito privado por cuenta. Precios calculados por el backend, control de versiones y vista móvil.
- **Demo aislada:** base independiente con stock ficticio y usuario SQL limitado, sin copiar cuentas del proyecto principal. [Preparación y recorrido](docs/carrito-demo.md).
- **Pedidos demo:** revisión del carrito, reserva temporal, precios conservados y Mis pedidos con cancelación/vencimiento. Reintentos sin duplicar pedidos y salidas de inventario que respetan reservas. [Guía de pedidos](docs/pedidos-reservas.md).
- **Mercado Pago de prueba:** Checkout Pro Orders, Webhook firmado, consulta al proveedor y salida única. En la demo aislada se verificó una aprobación sandbox con notificación auténtica, confirmación automática y comprobante; un intento independiente en procesamiento no descontó stock. Rechazos y fallos también se comprobaron con respuestas controladas; falta completar el rechazo externo definitivo. [Evidencia y alcance](docs/pagos-mercadopago.md).
- **Operación y documentación:** migraciones con checksum, respaldos restaurables, Swagger y solicitudes manuales de Postman.
- **Seguridad revisada:** permisos por propietario, sesiones revocables, protección de Host/origen, JSON explícito, cuotas y logs sin secretos. [Matriz OWASP, evidencia y límites](docs/seguridad-owasp.md).

Las semillas completas preparan **41 productos y 19 fichas técnicas**. Son repetibles, no crean cuentas y cargan stock cero: para demostrar inventario, registrar una entrada como administrador. Los precios y las fichas son ilustrativos. La ampliación agrega 13 productos y preserva los 28 anteriores.

También se puede reemplazar el catálogo de demostración por una captura real de Compra Gamer: [importación, respaldo y alcance de las fichas](docs/importacion-compragamer.md). El comando descarga primero y reemplaza después, con stock propio cero y sin modificar cuentas. No ejecutar las semillas de demostración después si se desea mantener exclusivamente el catálogo importado.

## Ejecutar desde una copia nueva

Requisitos: Git, **Node.js 24.x** con npm y **PostgreSQL 19 local** en ejecución. El usuario SQL necesita crear bases para `db:create` o restauraciones. Para respaldos, también se requieren `pg_dump` y `pg_restore` de la misma versión del servidor.

```powershell
git clone https://github.com/JallinskyLuca/proyecto-Backend.git
cd proyecto-Backend
npm ci
Copy-Item .env.example .env
node --input-type=module -e "import { randomBytes } from 'node:crypto'; console.log(randomBytes(32).toString('hex'))"
```

Copiar la clave generada en `JWT_SECRET` del `.env` privado. Completar `PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER` y `PGPASSWORD`; establecer **`STORAGE_DRIVER=postgres`**. El puerto debe coincidir con la instalación: el ejemplo usa `5433`; PostgreSQL suele usar `5432`. Si la contraseña contiene `#` o espacios, escribirla entre comillas. No sobrescribir un `.env` existente.

```powershell
npm run db:create
npm run db:migrate
npm run db:check
npm run db:seed
npm run db:seed:armador
npm start
```

| Acceso predeterminado | Dirección |
| --- | --- |
| Catálogo y administración | [localhost:3000/catalogo/](http://localhost:3000/catalogo/) |
| Armador | [localhost:3000/catalogo/#armador](http://localhost:3000/catalogo/#armador) |
| Mis pedidos (solo demo) | [localhost:3012/catalogo/#pedidos](http://localhost:3012/catalogo/#pedidos) |
| Swagger UI | [localhost:3000/api/docs/](http://localhost:3000/api/docs/) |
| Contrato OpenAPI | [localhost:3000/api/openapi.json](http://localhost:3000/api/openapi.json) |
| Diagnóstico HTTP | [localhost:3000/](http://localhost:3000/) |

Si se cambia `PORT`, usarlo también en las URLs y Postman. `npm run dev` reinicia al editar código; los cambios de `.env` requieren reiniciar el proceso. El servidor escucha solamente en la computadora local (`127.0.0.1`).

Para probar el carrito con datos separados, ejecutar `npm run demo:prepare` y luego `npm run demo:start`. Abrir **[demo del carrito en localhost:3012](http://localhost:3012/catalogo/#carrito)** o su **[Swagger](http://localhost:3012/api/docs/)**. La preparación inicial crea 41 productos con 10 unidades ficticias por producto y genera el archivo privado `.env.demo`; repetirla no reinicia el inventario. No crea cuentas predeterminadas. [Guía del carrito y controles de seguridad](docs/carrito-demo.md).

Para practicar sin SQL, conservar `STORAGE_DRIVER=json` y ejecutar las dos semillas antes de iniciar. Ese modo guarda sus datos independientes en `.local-data/`; no replica PostgreSQL. Express sirve el frontend y Swagger: no hay otro servidor ni compilación.

## Habilitar la administración

1. Registrarse desde **Crear cuenta**. Todo registro público crea rol `usuario`.
2. Detener el servidor y promover esa cuenta desde la terminal local:

```powershell
npm run user:role -- --email "tu-correo@example.com" --rol admin
npm start
```

Ingresar con esa cuenta para ver **Administración**. No hay usuarios ni contraseñas predeterminados. La clave JWT, la contraseña SQL y la contraseña de una cuenta son credenciales diferentes.

## Arquitectura y datos

Monolito organizado por capas y patrón **Repository**. La interfaz presenta los resultados; las reglas y los permisos se ejecutan en el servidor. SQL y JSON comparten los contratos de los servicios.

```mermaid
flowchart LR
    UI[Catálogo / Postman / Swagger] --> HTTP[Rutas y middlewares]
    HTTP --> C[Controladores]
    C --> S[Servicios y validadores]
    S --> R[Repositorios]
    R --> PG[(PostgreSQL)]
    R --> JSON[JSON alternativo]
```

El [diagrama de tablas y las decisiones de diseño](docs/arquitectura.md) explican las relaciones, las transacciones y la cotización. El esquema se versiona en `database/migrations/`; las migraciones aplicadas se conservan sin modificar.

| Carpeta | Responsabilidad |
| --- | --- |
| `src/routes`, `controllers`, `middlewares` | HTTP, autenticación y autorización |
| `src/services`, `validators`, `utils` | Casos de uso y reglas de negocio |
| `src/repositories`, `src/database` | Persistencia, transacciones, migraciones y respaldos |
| `src/pdf` | Plantilla PDF, marca, tablas, paginación y fuentes locales con licencia |
| `public/catalogo` | Interfaz responsive sin dependencias externas en el navegador |
| `public/api-docs` | Contrato OpenAPI y explorador local |
| `database/seeds`, `scripts` | Datos de demostración y comandos locales |
| `postman` | Solicitudes manuales para recorrer las funciones de la API |

## Probar la API

**Swagger:** abrir `/api/docs/`, desplegar una operación y seleccionar **Try it out → Execute**. Para rutas protegidas, ejecutar login y pegar solamente su `token` en **Authorize**. Se requiere rol administrador donde se indica. Las escrituras cambian esta instalación. La autorización no se conserva al recargar y el validador remoto está deshabilitado.

La API acepta cuerpos **JSON sin compresión**, con `Content-Type: application/json`; otros formatos responden 415. Usar la dirección local y el mismo origen en el navegador. Postman sin `Origin` sigue funcionando. Existe una cuota general de **300 solicitudes/minuto/IP** y límites más estrictos según la operación. [Recorrido manual de seguridad](docs/seguridad-owasp.md).

**Postman:** importar `postman/geb-hardware.postman_collection.json` y `postman/geb-hardware.postman_environment.example.json`. Seleccionar el entorno, ajustar `base_url` y completar las credenciales dentro de Postman. Ejecutar Login y copiar manualmente el token a la variable `token`; copiar también los IDs que requiera cada solicitud. La colección contiene **42 solicitudes manuales**, sin scripts de tests ni aserciones. Las escrituras de carrito requieren copiar su versión actual a `carrito_version`; una versión antigua devuelve 409. Para pedidos demo, copiar también `carrito_revision`, generar `pedido_clave` UUID v4 y conservar esos valores al reintentar la misma confirmación; el [recorrido está explicado aquí](docs/pedidos-reservas.md). El Access Token de Mercado Pago es otro secreto y permanece exclusivamente en `.env.demo`.

Para el armador, consultar primero `/api/configuraciones/opciones` y completar `procesador_id`, `motherboard_id` y `memoria_id`. Las escrituras de productos, categorías e inventario requieren administrador. No exportar un environment con credenciales o tokens reales.

El [manual completo](docs/guia-proyecto.md) explica la instalación y el recorrido manual por las funciones. A pedido del propietario, esta edición conserva el código del proyecto y retira la suite de tests, sus scripts y el workflow de CI; la [limpieza está documentada](docs/limpieza.md).

Para respaldo manual usar `npm run db:backup`. Para restaurar, `npm run db:restore -- --file .backups/archivo.dump`: se crea una base nueva y no se reemplaza la activa. En Windows se busca `PostgreSQL/19/bin`; en otros sistemas se usa `PATH`, o se define `PG_BIN_DIR`.

El [armador por pasos](docs/diseno-armador.md) permite elegir componentes mediante tarjetas, buscar y ordenar productos, consultar el total y revisar la compatibilidad al terminar. Incluye cooler del CPU a costo cero cuando su ficha lo confirma, presupuesto y PCs guardadas. En móvil usa un selector de pasos y un resumen desplegable, sin navegación horizontal de la página. Permite elegir DDR4 o DDR5: motherboard y RAM respetan esa generación y la API la valida. [Captura móvil de 375 px](docs/previews/armador-mobile-ddr5.png).

## Recorrido de presentación

El [guion de demostración](docs/presentacion.md) propone una exposición de 12–15 minutos: problema, arquitectura, catálogo, permisos, stock y compatibilidad. Incluye acciones que permiten mostrar qué resuelve específicamente el backend y cómo responde ante errores.

![Armador con datos ficticios de QA](docs/previews/geb-armador-escritorio.jpg)

## Alcance, costos y próximos pasos

Se ejecuta localmente con herramientas gratuitas, sin suscripciones ni hosting contratado. No requiere activar servicios pagos.

Es un proyecto educativo: no procesa compras ni pagos reales. El armador verifica las reglas cargadas en las fichas, incluidos gabinete, fuente y refrigeración; no certifica BIOS, QVL, consumo real, cableado ni montaje completo. Guarda configuraciones privadas y cotizaciones de referencia, sin reservar stock. Las capturas son históricas y pueden diferir del inventario y de la interfaz actual.

La evolución está documentada en el [plan de carrito, compra simulada con Mercado Pago, PDF profesional y seguridad OWASP](docs/plan-carrito-pagos-pdf-seguridad.md). **Las etapas 0, 1 y 2 están implementadas.** El código de la etapa 3 también está preparado y probado localmente; la aplicación Checkout Pro con Orders API ya está creada y la credencial de prueba fue validada. El gateway y la firma de Webhooks ya están configurados y se creó una order real de prueba. El pago sandbox ya fue acreditado con el comprador de prueba y conciliado, con una sola salida de stock demo. Tras corregir HMAC, se procesaron notificaciones reales de cancelación y una entrega controlada de aprobación duplicada: dos respuestas 200, una recepción y ningún descuento adicional. El evento original de aprobación sigue con 401 histórico en el panel; no se afirma un reenvío real de ese evento. Posteriormente, el pedido 46 completó la aprobación con un Webhook auténtico 200: confirmación automática, una única salida de una unidad y comprobante PDF descargable sin descuento adicional. El pedido 45 mostró procesamiento con Webhook auténtico, sin salida en esa comprobación. La migración 012 conserva el historial previo y retira enlaces de Preferences. `MP_HABILITADO=false` se conserva por defecto. El carrito no reserva inventario; el pedido reserva durante 15 minutos. Con pagos de prueba habilitados, solo una aprobación verificada con reserva vigente descuenta el stock demo. El gateway para notificaciones es separado (`npm run demo:gateway`, puerto 3013); el túnel nunca debe apuntar al backend completo. La etapa 4 está implementada: cotización y comprobante profesional con logo GEB, descarga directa, importes exactos, permisos y paginación; ver [guía de PDF](docs/pdf-profesional.md). La revisión local de seguridad está completada y documentada en la [matriz OWASP](docs/seguridad-owasp.md), con límites y pendientes explícitos. Restan los escenarios externos de pago indicados; no se declara certificación ASVS ni preparación completa para publicar. Se mantienen herramientas gratuitas y no se efectuaron cobros.

El [historial de desarrollo](docs/historial-desarrollo.md) resume las etapas y la [revisión de limpieza](docs/limpieza.md) registra esta simplificación. Los archivos retirados se pueden recuperar del historial de Git.

Repositorio: [JallinskyLuca/proyecto-Backend](https://github.com/JallinskyLuca/proyecto-Backend). Material del curso: [DiegoBottegoni/puerta18-backend](https://github.com/DiegoBottegoni/puerta18-backend).

