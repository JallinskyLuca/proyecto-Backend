# GEB Hardware

Catálogo de informática y electrónica con API REST, administración de productos e inventario y un armador básico de PC. Proyecto educativo desarrollado a partir del curso de backend, con una interfaz para probar los casos de uso.

**Node.js 24 · Express 5 · PostgreSQL · JavaScript · JWT · OpenAPI · Postman**

![Catálogo GEB Hardware](docs/previews/geb-hardware-catalogo.jpg)

## Qué permite demostrar

- **Catálogo:** búsqueda por palabras, filtros de categoría/precio, orden y paginación desde la API.
- **Productos y categorías:** metadatos, SKU único, relaciones SQL y desactivación reversible.
- **Inventario:** entradas/salidas con motivo, usuario e historial. Transacciones y bloqueo de filas para evitar stock negativo ante operaciones concurrentes.
- **Autenticación:** registro, login, roles, límite de intentos, cierre de sesión revocable y cambio de contraseña que cierra todas las sesiones.
- **Armador de PC:** reglas de socket, memoria, formato, ranuras y capacidad en el backend. Cotización con centavos exactos y disponibilidad consultada en el servidor.
- **Calidad:** pruebas HTTP en JSON y PostgreSQL, migraciones con checksum, respaldos restaurables, documentación interactiva y flujo de CI.

La instalación de demostración parte de **28 productos y seis fichas técnicas**. Las semillas son repetibles, no crean cuentas y cargan stock cero: para demostrar inventario, registrar una entrada como administrador. Los precios y las fichas son ilustrativos.

## Ejecutar desde una copia nueva

Requisitos: Git, **Node.js 24.x** con npm y **PostgreSQL 19 local** en ejecución. El usuario SQL necesita crear bases para `db:create` y las pruebas de integración. Para respaldos, también se requieren `pg_dump` y `pg_restore` de la misma versión del servidor.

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
| Swagger UI | [localhost:3000/api/docs/](http://localhost:3000/api/docs/) |
| Contrato OpenAPI | [localhost:3000/api/openapi.json](http://localhost:3000/api/openapi.json) |
| Diagnóstico HTTP | [localhost:3000/](http://localhost:3000/) |

Si se cambia `PORT`, usarlo también en las URLs y Postman. La vista previa en la computadora de desarrollo usa **[localhost:3010/catalogo/](http://localhost:3010/catalogo/)** y **[localhost:3010/api/docs/](http://localhost:3010/api/docs/)**. `npm run dev` reinicia al editar código; los cambios de `.env` requieren reiniciar el proceso.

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
| `public/catalogo` | Interfaz responsive sin dependencias externas en el navegador |
| `public/api-docs` | Contrato OpenAPI y explorador local |
| `database/seeds`, `scripts` | Datos de demostración y comandos locales |
| `tests`, `postman` | Pruebas automáticas y recorridos manuales |

## Probar la API

**Swagger:** abrir `/api/docs/`, desplegar una operación y seleccionar **Try it out → Execute**. Para rutas protegidas, ejecutar login y pegar solamente su `token` en **Authorize**. Se requiere rol administrador donde se indica. Las escrituras cambian esta instalación. La autorización no se conserva al recargar y el validador remoto está deshabilitado.

**Postman:** importar las colecciones de `postman/` y el environment de ejemplo; completar las credenciales únicamente en Postman. La [guía detallada](docs/historial-desarrollo.md#probar-con-postman) explica su orden y las modificaciones que realiza cada recorrido. La colección `armador` consulta compatibilidad sin modificar stock.

```powershell
npm test
npm run test:postgres
npm run test:backup
npm run test:instalacion
```

| Comando | Alcance |
| --- | --- |
| `npm test` | Configuración, validaciones, API JSON aislada, permisos, sesiones, catálogo, armador y contrato OpenAPI |
| `npm run test:postgres` | Migraciones, importación, semillas y API sobre una base SQL temporal que se elimina al terminar |
| `npm run test:backup` | Respaldo/restauración con datos ficticios, en bases temporales, con revocación de sesiones restauradas |
| `npm run test:instalacion` | Instala dependencias en una copia nueva, migra y carga una base temporal, repite semillas, ejecuta pruebas y verifica arranque/auth/inventario/armador; elimina la copia y la base al terminar |

Las pruebas SQL, de respaldo y de instalación requieren PostgreSQL configurado en `.env` y permiso `CREATEDB`; respaldo requiere además los ejecutables SQL. La prueba de instalación descarga dependencias mediante `npm ci`. No trabajan sobre las tablas de la base de desarrollo. En Windows se busca `PostgreSQL/19/bin`; en otros sistemas se usa `PATH`, o se puede definir `PG_BIN_DIR`.

**GitHub Actions:** el [workflow](.github/workflows/ci.yml) instala con `npm ci` y ejecuta las pruebas generales y SQL con Node 24 y un servicio PostgreSQL 19 temporal, en cada push y pull request. Usa credenciales ficticias, permisos de lectura y un runner estándar. La prueba de respaldo se ejecuta localmente; no forma parte de este workflow. Ver el [registro de validación de la entrega](docs/validacion-entrega.md) para resultados y límites de la verificación.

## Recorrido de presentación

El [guion de demostración](docs/presentacion.md) propone una exposición de 8–10 minutos: problema, arquitectura, catálogo, permisos, stock y compatibilidad. Incluye acciones que permiten mostrar qué resuelve específicamente el backend y cómo responde ante errores.

![Armador con datos ficticios de QA](docs/previews/geb-armador-escritorio.jpg)

## Alcance, costos y próximos pasos

Se ejecuta localmente con herramientas gratuitas, sin suscripciones ni hosting contratado. El workflow utiliza runners estándar de GitHub; para repositorios públicos su uso es gratuito según [GitHub](https://docs.github.com/en/billing/concepts/product-billing/github-actions). No requiere activar servicios pagos.

Es un proyecto educativo: no procesa compras ni pagos. El armador valida CPU, motherboard y RAM; no certifica soporte de BIOS, QVL, consumo, refrigeración ni montaje completo. No reserva stock ni guarda configuraciones. Las capturas muestran datos ficticios de prueba y pueden diferir del inventario actual.

Como evolución: configuraciones guardadas por usuario, pedidos con reserva transaccional de stock y recuperación de cuenta. Conviene completar cada caso de uso con pruebas antes de sumar infraestructura.

El [historial completo de desarrollo](docs/historial-desarrollo.md) conserva las etapas 1–13, contratos y apuntes del curso. La [etapa de preparación para la presentación](docs/validacion-entrega.md) registra estos últimos cambios.

Repositorio: [JallinskyLuca/proyecto-Backend](https://github.com/JallinskyLuca/proyecto-Backend). Material del curso: [DiegoBottegoni/puerta18-backend](https://github.com/DiegoBottegoni/puerta18-backend).

