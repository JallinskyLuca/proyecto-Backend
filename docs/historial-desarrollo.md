# GEB Hardware — Catálogo y backend de productos informáticos

Proyecto de aprendizaje del curso: API REST con Node.js, Express, autenticación JWT y PostgreSQL local, con un frontend para probar el catálogo, las cuentas y la administración. También conserva almacenamiento JSON opcional y ejemplos de Postman.

Repositorio del proyecto: <https://github.com/JallinskyLuca/proyecto-Backend>.
Material del profesor: <https://github.com/DiegoBottegoni/puerta18-backend>.

## Estado actual y costo

- CRUD de productos, registro, login y middleware de autenticación.
- Etapa 1 completada: dependencias coherentes, configuración del entorno y guía de pruebas.
- Etapa 2 completada: validación de entradas, normalización de emails y errores JSON centralizados.
- Etapa 3 completada: roles de usuario/administrador, Bearer estricto y límite de intentos de login.
- Etapa 4 completada: rutas, controladores, servicios y repositorios separados.
- Etapa 5 completada: PostgreSQL local conectado, esquema versionado e importación de datos.
- Etapa 6 completada: búsqueda, categorías, filtros de precio, orden y paginación en ambos almacenamientos.
- Etapa 7 completada: frontend responsive GEB Hardware, registro/login y administración de productos.
- Etapas 8–12 completadas: productos con metadatos y baja reversible, categorías relacionadas, stock con historial, sesiones revocables/cambio de contraseña y separación de datos privados con respaldos verificables.
- Etapa 13 completada: armador básico de PC con reglas de compatibilidad en el backend, cotización exacta y pantalla responsive.
- Catálogo local con **28 productos**: los 25 anteriores y tres componentes nuevos de demostración para comparar plataformas AM4/DDR4 y AM5/DDR5. Las cuentas, los productos anteriores y el stock real se conservaron.
- En esta instalación, productos y usuarios se guardan en PostgreSQL: base `tienda_backend`, puerto `5433` y `STORAGE_DRIVER=postgres` en el `.env` privado.
- Los JSON originales quedaron en el respaldo privado `.backups/legacy-json/`. Los archivos compartibles de `src/data/` contienen únicamente productos de ejemplo y un listado de usuarios vacío. No se sincronizan con PostgreSQL.
- Todo se ejecuta localmente, con herramientas gratuitas y sin contratar servicios.
- El modo JSON sigue disponible para practicar sin un servidor SQL y para ejecutar las pruebas aisladas de regresión.

## Requisitos e instalación

Usar Node.js 24.x y npm. La versión usada en la verificación de esta etapa fue Node.js 24.16.0 con npm 11.13.0.

Desde la carpeta del proyecto:

```powershell
npm ci
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
node --input-type=module -e "import { randomBytes } from 'node:crypto'; console.log(randomBytes(32).toString('hex'))"
```

Copiar la clave que imprime el último comando en `JWT_SECRET` dentro de `.env`:

```dotenv
PORT=3000
JWT_SECRET=<pegar aquí la clave generada, sin los signos de mayor y menor>
```

El texto entre `<...>` es una indicación: debe reemplazarse por la clave generada. No copiar claves de ejemplos ni compartir la propia. Cada instalación genera su clave. Si `.env` ya existe, editarlo sin sobrescribirlo.

`.env` es privado y Git lo ignora. `.env.example` se comparte porque contiene los nombres de las variables, sin una clave real. En la computadora donde se implementó esta etapa ya se generó un `.env` local.

`npm ci` instala las versiones exactas de `package-lock.json`; usarlo al clonar o reinstalar. Cuando se agregue o cambie una dependencia, usar `npm install` y guardar en Git tanto `package.json` como `package-lock.json`.

## Ejecutar

```powershell
npm run dev
```

Modo de desarrollo: reinicia al modificar el código. Para iniciar sin el observador:

```powershell
npm start
```

Dirección predeterminada: `http://localhost:3000`. Detener con `Ctrl+C`. Después de editar `.env`, reiniciar el proceso para recargar la configuración.

Ambos comandos cargan `.env` mediante Node, sin agregar una librería. El servidor requiere una `JWT_SECRET` de al menos 32 bytes, sin espacios exteriores, y un `PORT` entero entre 1 y 65535. Si se omite `PORT`, usa 3000. Una clave larga también debe ser aleatoria: la validación de longitud no comprueba su calidad.

Si el puerto está ocupado, cambiar `PORT` en `.env` y también `base_url` en Postman. Ejecutar `node src/app.js` ya no abre el servidor: el punto de entrada es `src/server.js` mediante los comandos anteriores.

Para configurar PostgreSQL en una instalación nueva, seguir la sección **PostgreSQL local**. La plantilla `.env.example` comienza en modo JSON para poder arrancar antes de configurar SQL; esta instalación ya quedó en modo PostgreSQL.

## Usar el frontend

Con el servidor iniciado, abrir [http://localhost:3000/catalogo/](http://localhost:3000/catalogo/). Si se cambia `PORT`, usar ese puerto también en el navegador. La vista previa de esta implementación se inició en [http://localhost:3010/catalogo/](http://localhost:3010/catalogo/) para evitar interferir con otros procesos locales.

No hay otro servidor, proceso de compilación ni suscripción: Express entrega HTML, CSS, JavaScript, fuentes e imágenes desde `public/catalogo/`. La web consume la misma API bajo `/api`; no se abre `index.html` directamente ni se necesitan credenciales de PostgreSQL en el navegador. `GET /` conserva su respuesta JSON de diagnóstico.

| Pantalla o acción | Qué permite probar | Endpoint |
| --- | --- | --- |
| Catálogo | Buscar, filtrar, ordenar, cambiar página y quitar filtros | `GET /api/productos` |
| Categorías | Ver las categorías existentes y sus cantidades totales | `GET /api/productos/categorias` |
| Ver producto | Consultar el detalle actualizado de un producto | `GET /api/productos/:id` |
| Crear cuenta | Registrar una cuenta común y entrar automáticamente | `POST /api/auth/register`, luego `/login` |
| Ingresar | Autenticarse, ver errores de credenciales o límite de intentos | `POST /api/auth/login` |
| Mi cuenta | Mostrar email/rol, restaurar la sesión y salir | `GET /api/auth/me`, `POST /api/auth/logout` |
| Mi cuenta → Cambiar contraseña | Verificar la clave actual, guardar una nueva y cerrar todas las sesiones | `POST /api/auth/password` |
| Administración → Agregar producto | Crear un producto con nombre, categoría y precio | `POST /api/productos` |
| Administración → Editar | Guardar los tres campos del producto | `PUT /api/productos/:id` |
| Administración → Precio | Cambiar únicamente su precio | `PATCH /api/productos/:id` |
| Administración → Desactivar | Ocultar del catálogo conservando stock e historial | `DELETE /api/productos/:id` |
| Mostrar también productos inactivos → Reactivar | Volver a publicar un producto conservado | `PATCH /api/productos/:id` con `activo: true` |
| Gestionar categorías | Crear y renombrar categorías relacionadas | `POST /api/categorias`, `PUT /api/categorias/:id` |
| Administración → Stock | Registrar entradas/salidas y consultar historial paginado | `POST` / `GET /api/productos/:id/movimientos` |
| Armador de PC / Armar mi PC | Elegir CPU, motherboard y RAM, consultar compatibilidad, precios y disponibilidad | `GET /api/configuraciones/opciones`, `POST /api/configuraciones/validar` |

El catálogo es público. Para habilitar **Administración**, ingresar con una cuenta que tenga rol `admin`; registrar una cuenta no le da esos permisos. La cuenta elegida por el propietario se creó y promovió explícitamente en la instalación local, sin agregar credenciales predeterminadas al código ni a este documento. En otra instalación, seguir **Roles y cuenta administradora**.

Los formularios tienen etiquetas, errores junto al campo, opción de mostrar contraseña y botones que indican el progreso. El catálogo presenta estados de carga, sin coincidencias y problemas de conexión con opciones para recuperarse. Las ventanas se pueden cerrar con Escape y devuelven el foco; la confirmación de desactivación enfoca inicialmente **Conservar producto**. La disposición se adapta a escritorio y móvil y respeta la preferencia de movimiento reducido. Las imágenes son ilustrativas; el stock se administra mediante movimientos y todavía no hay carrito ni compras.

El token se guarda en `sessionStorage` de la pestaña, no en almacenamiento permanente. Al recargar se comprueba `/api/auth/me` y el vencimiento cierra la sesión. **Cerrar sesión** llama a `/api/auth/logout`: revoca esa sesión en el servidor y después borra el token del navegador. Si falla la conexión, muestra un error y permite reintentar. Cambiar la contraseña revoca todas las sesiones, incluida la actual. Los permisos se comprueban en la API en cada solicitud protegida. Sigue pendiente la recuperación de contraseña y la posible migración a cookies HttpOnly con protección CSRF.

### Identidad y recursos locales

- La marca es **GEB HARDWARE**, la parte de hardware de GEB Soluciones Digitales. Se usa el isotipo proporcionado por el propietario en encabezado, pie, acceso y favicon, acompañado por el nombre Hardware en texto legible.
- Los PNG se copiaron sin modificar a `public/catalogo/assets/branding/`. `logo-geb-original.png` conserva también el logo completo de Soluciones Digitales como referencia; los originales del otro proyecto no se editaron.
- Las ilustraciones SVG de hardware se crearon para este catálogo. Son recursos decorativos, no fotografías ni identificación exacta de modelos comerciales.
- La tipografía Manrope se sirve localmente. Se obtuvo de `@fontsource-variable/manrope`, registrado como dependencia de desarrollo; la fuente y su licencia OFL están en `assets/fonts/`. El frontend funciona sin acceder a CDNs ni servicios externos.

Vista verificada de escritorio: [captura del catálogo](previews/geb-hardware-catalogo.jpg). Vista móvil: [captura responsive](previews/geb-hardware-mobile.jpg).

Las capturas anteriores corresponden a la etapa 7. Nuevas evidencias de QA con datos ficticios: [stock e historial](previews/geb-hardware-inventario.jpg) y [detalle en móvil](previews/geb-hardware-detalle-mobile.jpg). El catálogo real de 25 productos también se comprobó en navegador; la captura completa de esa pestaña falló en la herramienta de navegador, sin impedir su verificación funcional.

Armador verificado con stock ficticio aislado: [escritorio](previews/geb-armador-escritorio.jpg) y [móvil de 390 px](previews/geb-armador-mobile.jpg). En la base real el armador informa stock cero; validar una configuración no agrega ni reserva existencias.

## Estructura

```text
src/
  app.js                         Configura Express y exporta la aplicación
  server.js                      Abre el puerto y avisa si falla el arranque
  config/env.js                  Configuración del servidor, JWT y límites de login
  config/database.js             Selección del almacenamiento y parámetros de PostgreSQL
  config/pool.js                 Pool compartido, verificación de tablas y cierre de conexiones
  controllers/authController.js  Respuestas HTTP de registro/login/cuenta actual
  controllers/productosController.js  Respuestas HTTP del CRUD
  services/authService.js        Reglas de registro/login, hash y emisión de tokens
  services/usuariosService.js    Usuario público, permisos actuales y cambio de rol
  services/productosService.js   Validación y casos de uso del catálogo
  data/productos.json            Productos ficticios compartibles para importación
  data/usuarios.json             Listado vacío de ejemplo, sin cuentas reales
  middlewares/authMiddleware.js  Verifica el token
  middlewares/errorHandler.js    Construye las respuestas de error JSON
  middlewares/rolesMiddleware.js Permite escrituras solamente a administradores
  middlewares/loginLimiter.js    Limita intentos de login por IP
  repositories/usuariosRepository.js  Selecciona el repositorio de usuarios
  repositories/productosRepository.js Selecciona el repositorio de productos
  repositories/json/             Persistencia en archivos, para el modo JSON
  repositories/postgres/         Consultas SQL parametrizadas
  database/migraciones.js        Ejecuta migraciones pendientes con transacción y checksum
  database/importarJson.js       Valida e importa los JSON sin modificarlos
  database/crearBase.js          Crea la base configurada si no existe
  routes/routesAuth.js           Registro y login
  routes/routesProductos.js      CRUD de productos
  utils/ApiError.js              Representa los errores esperados de la API
  utils/roles.js                 Roles conocidos y compatibilidad con usuarios anteriores
  validators/validaciones.js     Valida y normaliza los datos de entrada
  validators/consultaCatalogo.js  Valida filtros, orden y paginación
  services/categoriasService.js  Categorías relacionadas y renombre
  services/sesionesService.js    Hash de identificadores y revocación
  database/transaccion.js        Transacciones SQL de una sola conexión
  database/sembrarCatalogo.js     Carga repetible de productos de demostración
  database/respaldos.js           pg_dump y restauración en una base nueva
  services/configuracionesService.js  Reglas del armador y cotización
  validators/especificaciones.js Fichas por tipo y selección estricta de IDs
  repositories/*/configuracionesRepository.js  Lecturas agrupadas del armador
  utils/importes.js              Centavos BigInt y salida decimal exacta
  database/sembrarArmador.js      Fichas y componentes de demostración repetibles
public/catalogo/
  index.html                    Catálogo, acceso y panel de administración
  styles.css                    Identidad GEB, formularios y diseño responsive
  app.js                        Estado de interfaz, sesión y acciones
  gestion.js                    Categorías, movimientos, cambio de contraseña y salida
  armador.js                    Selección y presentación del resultado de la API
  fichas.js                     Formulario administrativo y detalle técnico
  api.js                        Solicitudes HTTP, errores y tiempo de espera
  ui.js                         Formateo, escape de contenido y componentes HTML
  assets/                       Ilustraciones, logos y fuente locales
postman/
  backend-local.postman_collection.json
  backend-local.postman_environment.example.json
  login-limit.postman_collection.json
  catalogo.postman_collection.json
  gestion.postman_collection.json
  armador.postman_collection.json
scripts/
  cambiar-rol.js                 Asigna o quita el rol administrador desde la terminal
  database.js                    Comandos db:create/check/migrate/import-json
  probar-postgres-temporal.js    Levanta y elimina un servidor SQL de prueba aislado
database/
  migrations/001_initial.sql     Tablas e índices iniciales, sin datos ni contraseñas
  migrations/002_catalogo_indices.sql  Índices de precio y categoría normalizada
  migrations/003_productos_inventario.sql  Metadatos, categorías y movimientos
  migrations/004_sesiones.sql     Sesiones persistidas y revocables
  migrations/005_armador_pc.sql   Fichas técnicas relacionadas por producto
  seeds/productos.json           25 productos ilustrativos, sin usuarios
  seeds/armador.json              Seis fichas y tres componentes nuevos de demostración
tests/
  config.test.js                 Validación de la configuración
  api.test.js                    Prueba HTTP con datos temporales
  validaciones.test.js           Casos válidos/inválidos y errores con datos temporales
  seguridad.test.js              Roles, Bearer, permisos actuales y comando local
  login-limiter.test.js          Bloqueo del login y vencimiento de su ventana
  importacion.test.js            Validación de los datos antes de importarlos
  postgres.integration.js        Integración SQL real; se ejecuta explícitamente
  helpers/apiFixture.js          Crea una API aislada para las pruebas de seguridad
  helpers/catalogCases.js        Contrato de filtros compartido por JSON y SQL
  catalogo.test.js                Filtros y paginación sobre JSON aislado
  frontend.test.js                Recursos públicos, CSP y sesión /auth/me
  gestion.test.js                 Contrato de gestión en JSON
  helpers/gestionCases.js         Mismos casos funcionales sobre JSON y SQL
  seed.test.js                    Catálogo repetible, sin duplicados
  backup.integration.js           Respaldo/restauración real con datos ficticios
  armador.test.js                 Contrato del armador sobre JSON
  helpers/armadorCases.js         Mismas reglas sobre JSON y PostgreSQL
.local-data/                     Datos privados del modo JSON (ignorado)
.backups/                        Dumps y copia privada del JSON anterior (ignorado)
.env.example                     Variables requeridas, sin secretos
```

## Arquitectura y patrón Repository

La aplicación es un monolito organizado por responsabilidades. Express recibe HTTP, los servicios ejecutan los casos de uso y los repositorios acceden al almacenamiento:

```mermaid
flowchart LR
    A[Rutas y middlewares] --> B[Controladores HTTP]
    B --> C[Servicios y validaciones]
    C --> D[Repositorios]
    D --> E[(PostgreSQL)]
    D --> F[JSON cuando se selecciona ese modo]
```

- **Rutas:** declaran método, URL y middlewares. No leen archivos, ejecutan SQL ni generan hashes.
- **Controladores:** reciben parámetros/cuerpo, llaman al servicio y construyen la respuesta HTTP.
- **Servicios:** validan entradas y aplican reglas: producto existente, email único, rol por defecto y credenciales correctas. No reciben `req` ni `res`.
- **Repositorios:** implementan las operaciones de persistencia. Los módulos de selección eligen JSON o PostgreSQL con la misma interfaz, de modo que el servicio no cambia de reglas según el almacenamiento.
- **Middlewares:** resuelven autenticación, autorización, límite de login y errores. La consulta de la cuenta actual se delega al servicio de usuarios.

Se aplica Repository con objetos y funciones de módulos ES. El proyecto no necesita un contenedor de inyección de dependencias ni clases adicionales para estas responsabilidades. Se corrigió la generación de IDs del modo JSON para usar el máximo existente, en lugar de depender del orden del archivo. En PostgreSQL los IDs se generan mediante columnas identity.

El hash y la comparación con bcrypt ahora usan su API asíncrona. El repositorio vuelve a comprobar la unicidad después del hash y PostgreSQL la asegura también con un índice único: dos registros simultáneos del mismo email producen un 201 y un 409.

## PostgreSQL local

La conexión real usa PostgreSQL en `127.0.0.1:5433`, base `tienda_backend`. El backend HTTP sigue usando el puerto 3000. Al implementar esta etapa se crearon la base y las tablas, se importaron diez productos y un usuario y se verificó que ambos JSON originales siguieran intactos.

En otra instalación, completar estos valores en el `.env` privado:

```dotenv
STORAGE_DRIVER=json
PGHOST=127.0.0.1
PGPORT=5433
PGDATABASE=tienda_backend
PGUSER=postgres
PGPASSWORD='reemplazar-por-la-clave-de-tu-instalacion'
```

El valor de contraseña es un marcador: reemplazarlo por la contraseña local. Mantener el valor entre comillas si contiene `#` o espacios: un `#` sin comillas inicia un comentario y corta la contraseña. Las credenciales de PostgreSQL son distintas de las cuentas de la API y nunca se incluyen en Postman ni en `.env.example`.

Ejecutar con el servidor detenido:

```powershell
npm run db:create
npm run db:check
npm run db:migrate
npm run db:import-json
```

- `db:create` crea la base si falta; si existe, la conserva. La cuenta configurada necesita permiso para crear bases cuando se use este comando.
- `db:check` comprueba autenticación/conexión y muestra versión, base y usuario, sin imprimir la contraseña.
- `db:migrate` aplica los archivos SQL pendientes y registra su checksum en `schema_migrations`. Una segunda ejecución no recrea tablas; modificar una migración ya aplicada se rechaza. Para cambiar el esquema, agregar otra migración. Los checksums normalizan finales de línea para funcionar entre Windows y otros sistemas.
- `db:import-json` lee los JSON existentes y exige que ambas tablas estén vacías. Valida IDs, campos, precios, emails, roles y formato/costo de hashes bcrypt; detecta duplicados antes de escribir. Conserva IDs y hashes, normaliza textos/emails y asigna `usuario` cuando el registro anterior no tiene rol.

La importación inserta productos y usuarios en una transacción con bloqueo de las tablas; un error revierte las filas insertadas. Después ajusta las secuencias identity al siguiente ID libre. No sobrescribe registros, no cambia contraseñas y no modifica los JSON. Ejecutarla otra vez después de importar devuelve un error de destino no vacío; no es un comando para sincronizar cambios.

Al completar la preparación, cambiar `STORAGE_DRIVER=postgres` y reiniciar con `npm run dev`. En esta computadora ya se hizo. El arranque muestra `almacenamiento: postgres` y comprueba que existan ambas tablas antes de abrir el puerto. Si falla la conexión o falta el esquema, el servidor no arranca en modo JSON silenciosamente.

El pool reutiliza hasta cinco conexiones y se cierra al detener el proceso o terminar los comandos. Se usa `pg` con consultas parametrizadas y una única conexión por transacción, siguiendo la [guía de consultas](https://node-postgres.com/features/queries) y la [guía de transacciones](https://node-postgres.com/features/transactions). La configuración está preparada para este servidor local, con SSL desactivado.

### Tablas actuales

| Tabla | Datos y restricciones |
| --- | --- |
| `productos` | ID identity seguro, categoría por FK, SKU único, metadatos, precio `NUMERIC` positivo, stock no negativo y estado activo/inactivo. |
| `usuarios` | ID identity seguro, email normalizado con índice único, hash bcrypt y rol `usuario`/`admin`. |
| `schema_migrations` | Nombre, checksum y fecha de cada migración aplicada. |
| `categorias` | ID, nombre y clave normalizada única; productos vinculados por FK. |
| `movimientos_stock` | Producto, responsable, tipo, cantidad, motivo y saldos anterior/resultante. |
| `sesiones` | Hash del identificador de sesión, usuario, vencimiento y revocación. No guarda el JWT completo. |
| `componentes_pc` | Ficha opcional 1:1 con producto: tipo, socket, RAM, capacidad/ranuras y marca de demostración. Restricciones SQL por tipo. |

Desde la migración 003, `productos.categoria_id` referencia `categorias.id`: el nombre de categoría se obtiene mediante JOIN. El precio se guarda como decimal exacto en PostgreSQL; la API sigue devolviendo números JavaScript. Los cálculos monetarios y el redondeo se definirán antes de incorporar pedidos.

En pgAdmin, actualizar **Databases**, seleccionar `tienda_backend` y abrir **Query Tool**. Para revisar el catálogo:

```sql
SELECT p.id, p.sku, p.nombre, c.nombre AS categoria, p.precio, p.stock, p.activo
FROM productos p JOIN categorias c ON c.id = p.categoria_id ORDER BY p.id;
```

Para consultar roles sin mostrar hashes:

```sql
SELECT id, email, rol FROM usuarios ORDER BY id;
```

El comando `npm run user:role` carga `.env` y modifica la cuenta en el almacenamiento elegido. Con `STORAGE_DRIVER=postgres`, cambia PostgreSQL. No se promovió a ninguna cuenta automáticamente al importar. Cambiar al modo JSON selecciona `.local-data/`, independiente de la base SQL y de los ejemplos de `src/data/`; no copia cuentas ni cambios desde PostgreSQL.

## Roles y cuenta administradora

| Rol | Consultar productos | Crear, reemplazar, modificar y eliminar |
| --- | --- | --- |
| Sin login | Sí | No: 401 |
| `usuario` | Sí | No: 403 |
| `admin` | Sí | Sí, con un token válido |

Todo registro público crea una cuenta con `rol: "usuario"`. No se puede elegir el rol en el cuerpo del registro. Los usuarios anteriores sin `rol` se consideran usuarios comunes; no se promueve automáticamente a ninguna cuenta.

Para habilitar una cuenta administradora local:

1. Usar una cuenta existente, o registrarla desde Postman con `POST /api/auth/register` y un cuerpo JSON con `email` y `password`.
2. Detener el servidor con `Ctrl+C`.
3. Ejecutar el siguiente comando, reemplazando el email por el de esa cuenta:

```powershell
npm run user:role -- --email "tu-correo@example.com" --rol admin
```

4. Volver a iniciar con `npm run dev` y hacer login con esa cuenta.

El comando modifica únicamente el rol de la cuenta indicada, sin cambiar su contraseña. Rechaza emails inexistentes, duplicados previos y roles distintos de `admin` o `usuario`. Para quitar permisos, usar el mismo comando con `--rol usuario`. El comando funciona desde la terminal local y no existe un endpoint público para asignar administradores.

El middleware consulta el usuario y su rol actuales en cada escritura. Un token no concede permisos por incluir una propiedad `rol`; una cuenta eliminada pierde acceso y una cuenta degradada pierde permiso de escritura incluso con un token emitido antes. Una promoción también se reconoce en el token existente; repetir el login actualiza el rol informativo que devuelve la respuesta.

## Probar con Postman

### Preparar la colección principal

1. Preparar la cuenta administradora según la sección anterior e iniciar el backend con `npm run dev`.
2. Importar `postman/backend-local.postman_collection.json` y `postman/backend-local.postman_environment.example.json`.
3. Seleccionar el environment importado y completar `admin_email` y `admin_password` dentro de Postman. Son las credenciales de la cuenta elegida, no la clave JWT ni la contraseña de PostgreSQL.
4. Revisar la variable de colección `base_url`, inicialmente `http://localhost:3000`.
5. Ejecutar las 34 solicitudes en orden, individualmente o con el Runner local.

El environment de ejemplo está vacío. No guardar las credenciales dentro del archivo de ejemplo: completar sus valores en Postman. Las exportaciones reales de environments dentro de `postman/` quedan ignoradas por Git. La contraseña del login administrador se incorpora mediante `JSON.stringify` en el script previo para admitir comillas y otros símbolos.

| Pasos | Recorrido | Resultado esperado |
| --- | --- | --- |
| 1–3 | Disponibilidad, listado y escritura sin token | 200, 200 y 401 |
| 4–5 | Registro ficticio y login de usuario común | 201, 200 y rol `usuario` |
| 6 | Intentar registrarse como administrador | 400, detalle `rol` |
| 7 | Crear un producto con el usuario común | 403 |
| 8 | Login con las credenciales del administrador | 200 y rol `admin` |
| 9–10 | Crear y consultar el producto de prueba | 201 y 200 |
| 11–13 | PUT, PATCH y DELETE con usuario común | 403 en los tres casos |
| 14–16 | Esquema Basic, contenido adicional y token inválido | 401 en los tres casos |
| 17 | Actualizar el precio con administrador | 200 |
| 18–21 | Email duplicado, email inválido, contraseña corta y login incorrecto | 409, 400, 400 y 401 |
| 22–30 | Tipos incorrectos, precio negativo/null, PATCH vacío, PUT incompleto, ID inválido, campo desconocido y JSON mal formado | 400 con errores JSON |
| 31 | Desactivar el producto de prueba con administrador | 200; registro conservado |
| 32–34 | Cuenta actual de usuario, de administrador y sin token | 200, 200 y 401; sin hashes |

La colección guarda `usuario_token` para probar los rechazos y `token` para las operaciones del administrador. También completa `email_prueba` y `producto_id`. El usuario ficticio permanece en los datos; el producto se desactiva en el paso 31 y se conserva como registro inactivo. Si el recorrido se interrumpe después de crearlo, puede seguir activo hasta desactivarlo. La colección actúa sobre la API de `base_url`: usarla con el entorno local de desarrollo.

Los tokens duran una hora. Repetir el login si vencen; al cambiar `JWT_SECRET`, los tokens anteriores dejan de funcionar. Antes de compartir una exportación, vaciar `token` y `usuario_token`, y no incluir credenciales del environment.

Para crear solicitudes a mano, seleccionar **Body → raw → JSON**. Ejemplo de producto:

```json
{
  "nombre": "Producto de prueba",
  "categoria": "Pruebas",
  "precio": 100
}
```

En las escrituras, seleccionar **Authorization → Bearer Token** y usar un token de una cuenta administradora. El encabezado tiene el formato `Authorization: Bearer <token>`. El esquema Bearer admite mayúsculas/minúsculas; otros esquemas o contenido adicional se rechazan. La clave `JWT_SECRET` permanece en el servidor.

### Probar el catálogo por separado

Importar `postman/catalogo.postman_collection.json` y revisar su propia variable `base_url`. Sus doce solicitudes son de lectura, no requieren login ni modifican productos o usuarios. Cubren el listado paginado, categorías, búsqueda sin acentos, combinación de filtros, orden, segunda página, porcentaje literal y rechazos de consultas inválidas. Los resultados de una búsqueda dependen del catálogo; cero coincidencias también es una respuesta válida.

### Probar el límite del login por separado

Importar `postman/login-limit.postman_collection.json`. Antes de ejecutarla, detener y volver a iniciar el backend local para comenzar con contadores vacíos y los valores predeterminados. Ejecutar las seis solicitudes en orden: cinco logins incorrectos devuelven 401 y el sexto devuelve 429 con `Retry-After`.

Esta prueba consume intencionalmente el límite de la IP local. Ejecutarla al final de la práctica; el login vuelve a estar disponible al vencer la ventana o al reiniciar el proceso local. Los endpoints de productos no se bloquean por esta prueba. Una ejecución de la colección principal también incluye un login incorrecto, por lo que repetirla varias veces puede agotar la cuota.

### Probar productos completos, inventario y sesiones

Importar `postman/gestion.postman_collection.json`, elegir el environment privado de administrador y revisar el `base_url` de esta colección. Ejecutar sus **26 solicitudes en orden**. Crea una cuenta ficticia, una categoría y un producto completo, registra entrada/salida, comprueba rechazo por falta de stock, permisos, desactivación/reactivación e historial. Después verifica logout y cambio de contraseña **solo de la cuenta ficticia recién creada**, nunca de la cuenta administradora.

Al terminar se conservan la cuenta ficticia, la categoría y el producto inactivo con sus dos movimientos; no se eliminan historiales. Se cierran las sesiones utilizadas por esta colección y se comprueba que los tokens revocados reciban 401. Los tokens y credenciales del environment deben quedar vacíos antes de exportar o compartir. Estas solicitudes escriben en el destino de `base_url`: usar el entorno de desarrollo.

### Probar el armador sin login

Importar `postman/armador.postman_collection.json`, revisar su `base_url` y ejecutar sus **13 solicitudes en orden**. Antes deben estar aplicadas las migraciones y la semilla `db:seed:armador`. La primera solicitud obtiene los IDs actuales desde las opciones; no se copian IDs fijos de otra base. La colección comprueba combinaciones AM4/DDR4 y AM5/DDR5, diferencias de socket/memoria, tres kits que exceden capacidad/ranuras, datos inválidos, rechazo de un precio enviado por el cliente y conservación del stock.

La colección es de solo lectura, no requiere credenciales y no crea cuentas ni productos. Usa las fichas de demostración suministradas; si se cambiaron sus características, los casos esperados deben adaptarse. No exige stock positivo para validar la compatibilidad.

## Límite de intentos del login

Se usa `express-rate-limit` 8.7.5, una dependencia gratuita con licencia MIT. Los valores predeterminados son cinco respuestas fallidas por IP dentro de una ventana de quince minutos. Los logins correctos no consumen la cuota final; mientras una solicitud está en curso puede contar provisionalmente. Al alcanzar la cuota, los siguientes intentos de esa IP devuelven 429, incluso si contienen credenciales correctas, hasta el fin de la ventana.

Desde la etapa 11, los cambios de contraseña autenticados usan el mismo contador. Por ejemplo, varios intentos con contraseña actual incorrecta también pueden bloquear temporalmente el login desde esa IP. La validación del Bearer ocurre antes del limitador en la ruta de cambio de contraseña.

```dotenv
LOGIN_MAX_ATTEMPTS=5
LOGIN_WINDOW_MS=900000
```

Estas variables son opcionales: si no están en `.env`, se usan esos valores. Se valida que los intentos estén entre 1 y 10000 y la ventana entre 1 y 2147483647 milisegundos. Reiniciar después de cambiarlas. Las respuestas incluyen cabeceras `RateLimit` y, al bloquear, `Retry-After` en segundos. Los errores de validación del login que llegan a la ruta también consumen cuota; el JSON HTTP se interpreta antes del limitador.

Los contadores viven en memoria, se reinician al cerrar el proceso y no se comparten entre varios servidores. Es una protección básica para el entorno actual. Express mantiene `trust proxy: false` y usa la IP del socket: cambiar `X-Forwarded-For` no evita el límite. Al desplegar detrás de un proxy habrá que configurar cuáles proxies se confían y elegir un almacenamiento compartido si hay varios procesos. Ver la [configuración oficial del limitador](https://express-rate-limit.mintlify.app/reference/configuration) y la [guía de Express sobre proxies](https://expressjs.com/en/guide/behind-proxies/).

## Reglas de validación

Las escrituras se prueban como **raw → JSON**. No se convierten automáticamente precios enviados como texto ni otros tipos incorrectos. Se rechazan cuerpos que no sean objetos y campos desconocidos, para detectar errores de escritura y evitar modificaciones de campos no permitidos.

| Campo u operación | Regla |
| --- | --- |
| `id` en la ruta | Entero positivo seguro, máximo 9007199254740991; sin letras, decimales, espacios ni ceros iniciales. `1abc`, `1.5`, `0` y `01` son inválidos. |
| `nombre` | Texto no vacío, hasta 120 caracteres; se recortan los espacios exteriores. |
| `categoria` | Texto no vacío, hasta 80 caracteres; se recortan los espacios exteriores. |
| `precio` | Número JSON finito, mayor que cero y hasta 9007199254740991. `"100"`, `"abc"`, `null`, `true`, cero y negativos son inválidos. |
| POST y PUT de productos | Requieren los tres campos: `nombre`, `categoria` y `precio`. |
| PATCH de productos | Requiere al menos un campo permitido y válido; los demás conservan su valor. Enviar `null` no significa omitir un campo. |
| `email` | Texto con formato básico de email, hasta 254 caracteres. Se recortan espacios exteriores y se convierte a minúsculas antes de guardar, comparar o iniciar sesión. No comprueba que la dirección exista. |
| `password` al registrar | Texto no vacío, mínimo 8 caracteres y máximo 72 bytes en UTF-8. Los caracteres Unicode pueden ocupar varios bytes. |
| `password` al iniciar sesión | Texto no vacío, hasta 72 bytes en UTF-8. No se exige el mínimo nuevo de 8 caracteres a cuentas anteriores. |

La contraseña no se recorta ni convierte a minúsculas: sus espacios, símbolos y mayúsculas son significativos. Las comparaciones de email también normalizan los registros anteriores en memoria, sin reescribir el archivo. Los duplicados que ya existieran antes de esta etapa no se fusionan ni eliminan automáticamente.

El límite de precio evita valores no finitos y excesivos. PostgreSQL usa `NUMERIC`; la API devuelve números JavaScript y la interfaz muestra hasta dos decimales en ARS. La política de redondeo y los cálculos monetarios se definirán antes de incorporar pedidos.

## Búsqueda, filtros y paginación

Ejemplo: `GET /api/productos?buscar=teclado&categoria=perifericos&precioMin=10000&precioMax=50000&orden=precio_asc&pagina=1&limite=6`.

| Parámetro | Regla |
| --- | --- |
| `buscar` | Hasta 100 caracteres. Cada palabra debe aparecer en nombre, categoría, marca o SKU; se ignoran mayúsculas, acentos españoles y diferencias entre `ñ`/`n`. `%`, `_` y `\` se buscan literalmente. |
| `categoria` | Hasta 80 caracteres. Coincidencia completa con la misma normalización española; no búsqueda parcial. |
| `precioMin`, `precioMax` | Límites inclusivos, desde cero hasta el máximo seguro de JavaScript. Usar punto decimal, sin símbolo de moneda ni separadores de miles; el mínimo no puede superar el máximo. |
| `orden` | `id_asc` (predeterminado de la API), `id_desc`, `nombre_asc`, `precio_asc` o `precio_desc`. Los empates se resuelven por ID ascendente. |
| `pagina` | Entero de 1 a 1000000; predeterminado 1. |
| `limite` | Entero de 1 a 100; predeterminado 12. La interfaz usa seis productos por página y orden alfabético inicialmente. |
| `incluirInactivos` | `true` o `false` (predeterminado). `true` requiere token de administrador; incluye activos e inactivos. |

Los filtros se combinan con AND. Los parámetros desconocidos, repetidos o inválidos devuelven 400 con `details`. El nombre se ordena por su texto normalizado, sin distinguir acentos españoles; no se aplica orden numérico natural a números dentro del nombre.

El listado conserva `data` como array y agrega metadatos. **Cambio de compatibilidad:** una consulta sin parámetros ahora devuelve hasta doce productos; para recorrer un catálogo mayor, seguir las páginas. Una página fuera del total devuelve 200 con `data: []`; si el catálogo está vacío, `total` y `paginas` valen cero.

```json
{
  "status": "success",
  "data": [],
  "paginacion": {
    "pagina": 1,
    "limite": 12,
    "total": 0,
    "paginas": 0,
    "hayAnterior": false,
    "haySiguiente": false
  }
}
```

`GET /api/productos/categorias` y `GET /api/categorias` devuelven `data: [{ "id": 1, "valor": "perifericos", "nombre": "Periféricos", "cantidad": 5 }]` como ejemplo de estructura. Las cantidades corresponden a los productos activos de cada categoría, sin aplicar los filtros de búsqueda. Las categorías sin productos también aparecen con cantidad cero para poder seleccionarlas al crear uno. Las variantes de mayúsculas/acentos comparten una clave única y los productos usan una relación por ID.

JSON y PostgreSQL comparten el contrato y los mismos casos de prueba. SQL parametriza los valores, escapa comodines de `LIKE` y elige el orden de una lista cerrada. El conteo y la página se obtienen con una sola sentencia para compartir la misma vista de los datos. La migración `002_catalogo_indices.sql` agrega índices para precio y categoría normalizada; la búsqueda por fragmentos sigue sin un índice de texto especializado. Antes de optimizar un catálogo grande habrá que medir sus consultas reales.

## Formato de los errores

Los errores de la API usan `status: "error"` y `message`. Los errores de validación agregan `details` con el campo y su problema, sin devolver la contraseña ni el valor enviado.

Ejemplo: crear un producto con nombre compuesto solo por espacios devuelve HTTP 400:

```json
{
  "status": "error",
  "message": "Los datos enviados no son válidos",
  "details": [
    {
      "field": "nombre",
      "message": "Debe ser un texto de entre 1 y 120 caracteres, sin contar espacios exteriores"
    }
  ]
}
```

| HTTP | Significado actual |
| --- | --- |
| 400 | Datos inválidos, JSON mal formado o ID con formato incorrecto. |
| 401 | Credenciales incorrectas, token ausente/inválido/vencido, formato de autenticación incorrecto o usuario del token inexistente. |
| 403 | Usuario autenticado sin permisos de administrador para escribir productos. |
| 404 | Ruta o producto inexistente. |
| 409 | Email, SKU o categoría duplicados; stock insuficiente/excesivo, producto inactivo o cambio concurrente de credenciales. |
| 413 | Cuerpo mayor a `100kb` o demasiados parámetros de formulario. |
| 415 | Codificación de cuerpo o caracteres no soportada. |
| 429 | Límite de intentos de login alcanzado; consultar `Retry-After`. |
| 500 | Falla interna, como un archivo de datos ilegible o JSON almacenado corrupto. La respuesta es genérica. |

El middleware final distingue el JSON inválido enviado por HTTP de un archivo JSON interno dañado. Los errores internos no muestran rutas del sistema, claves ni stack traces. No dañar los archivos reales para probar el 500: las pruebas automatizadas simulan ese caso únicamente en copias temporales.

## Endpoints actuales

| Método | Ruta | Acceso |
| --- | --- | --- |
| GET | `/` | Público |
| POST | `/api/auth/register` | Público; siempre crea un usuario común |
| POST | `/api/auth/login` | Público; con límite por IP |
| GET | `/api/auth/me` | Token válido; cuenta pública y rol actual |
| POST | `/api/auth/logout` | Token válido; revoca esa sesión |
| POST | `/api/auth/password` | Token válido y contraseña actual; revoca todas las sesiones al cambiarla |
| GET | `/catalogo/` | Frontend público; administración según rol |
| GET | `/api/productos` | Público; filtros y paginación |
| GET | `/api/productos/categorias` | Público; categorías y cantidades |
| GET | `/api/categorias` | Público; categorías relacionadas y cantidades |
| POST | `/api/categorias` | Administrador; crear categoría |
| PUT | `/api/categorias/:id` | Administrador; renombrar categoría |
| GET | `/api/productos/:id/movimientos` | Administrador; historial paginado |
| POST | `/api/productos/:id/movimientos` | Administrador; registrar entrada/salida |
| GET | `/api/productos/:id` | Público |
| POST | `/api/productos` | Token de administrador |
| PUT | `/api/productos/:id` | Token de administrador |
| PATCH | `/api/productos/:id` | Token de administrador |
| DELETE | `/api/productos/:id` | Token de administrador; desactiva sin borrar |
| GET | `/api/configuraciones/opciones` | Público; fichas activas agrupadas, sin caché |
| POST | `/api/configuraciones/validar` | Público; compatibilidad y cotización sin escrituras |

## Productos completos, categorías e inventario

Los productos agregan `descripcion` (hasta 2000 caracteres), `marca` (hasta 80), `sku` único (3–40 letras, números, guiones o guiones bajos; se normaliza a mayúsculas), `imagen` (identificador de una ilustración local), `activo`, `stock`, `categoriaId`, `creadoEn` y `actualizadoEn`. Se conservan `id`, `nombre`, `categoria` como nombre legible y `precio`. No se aceptan URLs de imágenes ni cargas de archivos; el selector usa los SVG locales disponibles.

POST/PUT requieren nombre, precio y `categoriaId` existente o el campo anterior `categoria`. Si se usa el nombre anterior, se resuelve o crea una categoría compartida por su clave normalizada; si se envían ID y nombre, deben coincidir. POST genera un SKU cuando se omite y comienza con stock cero. PUT reemplaza los campos básicos requeridos y conserva los metadatos opcionales omitidos; PATCH cambia solo lo enviado. SKU duplicado devuelve 409. Los timestamps antiguos corresponden a la incorporación del esquema, no a la fecha histórica de compra.

Ejemplo de creación (reemplazar `categoriaId` por uno obtenido de `/api/categorias`):

```json
{
  "nombre": "Módulo de control",
  "categoriaId": 1,
  "precio": 2500,
  "marca": "Genérica",
  "sku": "GEB-CONTROL-001",
  "descripcion": "Módulo para prácticas de electrónica de baja tensión.",
  "imagen": "rele",
  "activo": true
}
```

**Baja reversible:** DELETE cambia `activo` a `false`. No borra el registro, no libera el SKU ni modifica su saldo o movimientos. El listado público lo omite y su detalle público responde 404. Un administrador puede consultar su detalle con Bearer y listar todos con `?incluirInactivos=true`; un usuario común recibe 403 y sin token se recibe 401. PATCH con `{"activo":true}` lo reactiva. La interfaz distingue **Desactivar** y **Reactivar**.

Las categorías se crean con `POST /api/categorias` y `{"nombre":"Almacenamiento"}`; se renombran con PUT al ID. Su ID permanece estable, el nuevo nombre se refleja en todos los productos y las variantes de acentos/mayúsculas no generan categorías distintas. No hay endpoint para borrar categorías.

**Inventario:** `stock` no se puede modificar por POST/PUT/PATCH de producto. Para registrar existencias, usar `POST /api/productos/:id/movimientos` como administrador:

```json
{ "tipo": "entrada", "cantidad": 5, "motivo": "Ingreso de mercadería" }
```

`tipo` es `entrada` o `salida`; `cantidad` es un entero de 1 a 1000000 y `motivo` tiene entre 3 y 500 caracteres. El saldo máximo es 2147483647. La respuesta 201 contiene `data.producto` actualizado y `data.movimiento` con ID, responsable, fecha y saldos anterior/resultante. Una salida que dejaría saldo negativo o un movimiento sobre un producto inactivo devuelve 409, sin alterar saldo ni historial.

`GET /api/productos/:id/movimientos?pagina=1&limite=20` devuelve historial descendente por ID y el contrato `paginacion`. Ambos parámetros tienen los mismos límites generales del catálogo; los demás se rechazan. El historial es exclusivo de administradores, también para productos inactivos. No existen rutas para editar o borrar movimientos. En PostgreSQL, el bloqueo de la fila con `FOR UPDATE`, la inserción del movimiento y el cambio de saldo comparten una transacción corta: [bloqueos de filas](https://www.postgresql.org/docs/19/explicit-locking.html). Se probaron dos salidas simultáneas de una única unidad: una devuelve 201 y la otra 409.

El modo JSON guarda saldo e historial dentro del mismo registro privado y reemplaza el archivo de forma atómica. Es una alternativa de aprendizaje de un solo proceso; para concurrencia entre varios procesos se debe usar PostgreSQL.

## Sesiones revocables y cambio de contraseña

Cada login genera un JWT HS256 con `jti` aleatorio y vencimiento de una hora. El servidor persiste únicamente el hash SHA-256 del identificador de sesión, el usuario y su vencimiento/revocación. Un JWT firmado también necesita una sesión vigente vinculada a esa cuenta. Los tokens anteriores a la migración 004 no tienen ese registro: **volver a iniciar sesión una vez**. No cambiaron las contraseñas ni los roles de las cuentas existentes.

- `POST /api/auth/logout`, con Bearer: revoca solo esa sesión. Otras sesiones de la misma cuenta siguen disponibles. Una nueva solicitud con ese token recibe 401.
- `POST /api/auth/password`, con Bearer y `{"passwordActual":"...","passwordNueva":"..."}`: verifica la clave actual, exige una nueva diferente de al menos ocho caracteres y hasta 72 bytes UTF-8, guarda bcrypt y revoca todas las sesiones en la misma operación. Devuelve 200 y exige volver a ingresar. Clave actual incorrecta: 400; cambio concurrente de credenciales: 409.
- Login y cambio de contraseña comparten el límite de intentos por IP. Los fallos consumen cuota; una operación exitosa no la consume. El rechazo 429 incluye `Retry-After`.

El login vuelve a comprobar el hash de contraseña al crear la sesión: una validación que quedó en curso no puede abrir una sesión usando credenciales anteriores a un cambio ya guardado. En SQL, el bloqueo de usuario serializa la creación de sesión con su cambio de contraseña. El rol sigue consultándose en los datos actuales; no se confía en el JWT para autorizar escrituras.

En el frontend se mantiene Bearer en memoria/sessionStorage para compartir el flujo con Postman. Se agregó **Mi cuenta → Cambiar contraseña**, con confirmación visual y limpieza de campos al cerrar. La revocación sigue la necesidad de invalidar tokens al salir descrita por [OWASP](https://cheatsheetseries.owasp.org/cheatsheets/JSON_Web_Token_Cheat_Sheet.html). No se incorporaron refresh tokens, recuperación por email ni cookies en esta etapa.

## Datos de ejemplo y ampliación a 25 productos

```powershell
npm run db:seed
```

El comando usa `STORAGE_DRIVER`: en PostgreSQL carga la base configurada y en JSON carga `.local-data/`. La fuente compartible es `database/seeds/productos.json`, con 25 ejemplos y ningún usuario. Se usa SKU estable para evitar duplicados al repetir. En productos ya existentes con el mismo nombre solo completa descripción/marca/imagen que todavía tengan sus valores iniciales; no sobrescribe nombres, precios, categorías, estado, stock ni cuentas. Si el SKU existe con otro nombre, lo conserva sin aplicar la descripción de otro producto.

En esta computadora se agregaron **15 productos**, se completaron metadatos de nueve existentes y se conservaron los diez IDs/nombres/precios anteriores. Hay seis categorías: Almacenamiento, Componentes, Conectividad, Electrónica, Herramientas y Periféricos. Los productos nuevos incluyen SSD, motherboard, fuente, gabinete, monitor, adaptador WiFi, hub USB, protoboard, cables Dupont, relé, sensor DHT11, pantalla OLED, multímetro y soldador. Son ejemplos de catálogo con precios ilustrativos, sin promesas comerciales ni existencias inventadas.

Para una base SQL nueva se puede usar `db:create`, `db:migrate`, seleccionar `STORAGE_DRIVER=postgres` y ejecutar `db:seed`; después iniciar el servidor y registrar una cuenta propia. `db:import-json` se conserva para una importación inicial con tablas de productos/usuarios vacías; no se utiliza para ampliar una base ya ocupada. `src/data/productos.json` contiene la misma selección de ejemplos y `src/data/usuarios.json` es `[]`. El modo JSON no escribe en esos archivos: crea sus archivos privados bajo `.local-data/` (variable opcional `JSON_DATA_DIR` para pruebas).

## Respaldo y restauración local sin sobrescribir la base

Se necesitan `pg_dump` y `pg_restore` de una versión compatible con el servidor. En Windows se buscan por defecto en `C:/Program Files/PostgreSQL/19/bin`; si cambia la instalación, configurar `PG_BIN_DIR` en `.env`. En otros sistemas se usan los ejecutables del PATH. Los comandos toman las credenciales de `.env` y no las incorporan a argumentos ni logs.

```powershell
npm run db:backup
npm run db:restore -- --file ".backups/nombre-del-respaldo.dump"
```

El primer comando crea un dump en formato custom de PostgreSQL dentro de `.backups/`. El segundo acepta un `.dump` de esa carpeta y crea una base nueva `restore_<identificador>`; restaura en una transacción, sin `--clean`, sin sobrescribir bases existentes y sin modificar `PGDATABASE`. Las sesiones restauradas se revocan para evitar reactivar accesos antiguos. La cuenta SQL necesita permiso para crear bases. Si falla, informa el nombre del destino nuevo para revisarlo y conserva la base original.

Para comprobar una restauración, actualizar **Databases** en pgAdmin, abrir la base `restore_...` que informó el comando y revisar tablas, conteos y datos. Solo después de verificarla se puede elegirla cambiando `PGDATABASE` en el `.env` privado, ejecutar `db:migrate` si el respaldo es de una etapa anterior y reiniciar el servidor. [pg_dump](https://www.postgresql.org/docs/current/app-pgdump.html) y [pg_restore](https://www.postgresql.org/docs/current/app-pgrestore.html) documentan el formato y las opciones utilizadas.

`.backups/`, `.local-data/`, `.env` y los environments privados de Postman están excluidos de Git. Antes de modificar la base real se creó un dump privado y se copiaron los dos JSON anteriores a `.backups/legacy-json/`; los usuarios reales de PostgreSQL permanecieron intactos. Se reemplazó el contenido compartible del JSON de usuarios por `[]`. No se reescribió el historial Git. Los respaldos contienen información privada: no compartirlos ni subirlos al repositorio. Los comandos son manuales; todavía no hay programación automática, cifrado ni copia fuera del equipo.

## Armador básico de PC

Abrir [Armador de PC](http://localhost:3010/catalogo/#armador) en la vista previa actual, o `/catalogo/#armador` en el puerto configurado. También se accede desde **Armar mi PC** en el catálogo o el botón **Armador de PC**. Es público y permite elegir un procesador, una motherboard, un producto de RAM y su cantidad. El navegador envía IDs y muestra la respuesta; las reglas y los importes se resuelven en el backend.

### Preparación y mantenimiento de fichas

```powershell
npm run db:migrate
npm run db:seed:armador
```

El segundo comando usa `STORAGE_DRIVER`, igual que la semilla general. Carga seis fichas de demostración: aprovecha el procesador AM4, la motherboard AM4 y el kit DDR4 existentes y agrega un procesador AM5, una motherboard AM5/DDR5 y un kit DDR5 ficticios. Ejecutarlo otra vez no duplica productos ni reemplaza una ficha existente. Los productos se identifican por SKU; si el nombre de un SKU existente cambió, se omite para no asignarle datos de otro modelo. No modifica cuentas, precios existentes ni stock. Si una ficha se quitó explícitamente y se vuelve a ejecutar la semilla, se completa otra vez como ficha faltante.

En la base local se aplicó `005_armador_pc.sql`, se crearon seis fichas y el catálogo pasó de 25 a 28 productos, conservando los anteriores y ambas cuentas. Se hizo un respaldo privado antes de migrar. Los precios y límites de los ejemplos son didácticos: incluso los productos existentes llevan `demostracion: true` hasta confirmar la ficha de su modelo concreto.

Un administrador puede mantener `especificaciones` desde **Administración → Editar → Ficha para el armador**, o mediante POST/PUT/PATCH de productos. Los campos permitidos dependen del tipo:

| Tipo | Campos técnicos requeridos |
| --- | --- |
| `procesador` | `socket`: 2–20 letras/números/guiones; se normaliza a mayúsculas. |
| `motherboard` | `socket`, `tipoMemoria` (`DDR4`/`DDR5`), `formatoMemoria` (`DIMM`/`SO-DIMM`), `ranurasMemoria` (1–8), `memoriaMaxGb` (1–2048). |
| `memoria` | `tipoMemoria`, `formatoMemoria`, `capacidadGb` (1–2048 por producto/kit), `modulos` (1–8 por producto/kit). La capacidad debe distribuirse en módulos iguales. |

Todos admiten `demostracion` booleano, predeterminado `true`. Marcarlo `false` solo identifica una ficha cargada manualmente; no es una certificación automática de sus datos. Un kit 2×16 GB se representa con `capacidadGb: 32` y `modulos: 2`. Enviar campos de otro tipo, cantidades como texto o una ficha incompleta devuelve 400. Para quitar la ficha, enviar `especificaciones: null`. Omitir la propiedad en una actualización conserva la ficha anterior. El stock sigue cambiándose únicamente mediante movimientos.

Ejemplo de PATCH de ficha de motherboard (nombre, precio y demás datos se conservan):

```json
{
  "especificaciones": {
    "tipo": "motherboard",
    "socket": "AM4",
    "tipoMemoria": "DDR4",
    "formatoMemoria": "DIMM",
    "ranurasMemoria": 2,
    "memoriaMaxGb": 64,
    "demostracion": true
  }
}
```

SQL guarda la ficha en `componentes_pc`, con `producto_id` como PK/FK y restricciones que exigen una forma coherente para cada tipo. Producto y ficha se guardan en la misma transacción. La baja del producto conserva su ficha; los componentes inactivos no aparecen en las opciones públicas. JSON presenta el mismo contrato dentro del archivo privado.

### API y reglas de compatibilidad

`GET /api/configuraciones/opciones` no admite parámetros. Devuelve `data` con `alcance`, `moneda: "ARS"` y arrays `procesadores`, `motherboards` y `memorias`. Incluye solo productos activos con ficha, aunque su stock sea cero. Cada opción contiene ID, nombre, SKU, imagen, stock, precio decimal como texto y especificaciones. Las respuestas del armador usan `Cache-Control: no-store`.

`POST /api/configuraciones/validar` recibe únicamente estos campos; los IDs siguientes son ilustrativos y deben tomarse del listado de opciones:

```json
{
  "procesadorId": 7,
  "motherboardId": 13,
  "memoriaId": 8,
  "cantidadMemorias": 1
}
```

Los tres IDs deben ser números enteros positivos seguros, distintos entre sí. `cantidadMemorias` es un entero de 1 a 8, predeterminado 1, y cuenta unidades del mismo producto de RAM, no módulos sueltos. Por ejemplo, tres unidades de un kit de dos módulos ocupan seis ranuras y suman tres veces su capacidad. No se combinan distintos modelos de RAM en esta versión.

El servicio consulta de nuevo los tres productos y verifica:

1. Ficha existente y tipo correcto para cada posición.
2. Mismo socket entre procesador y motherboard.
3. Misma generación y formato de memoria entre RAM y motherboard.
4. Módulos totales dentro de las ranuras disponibles y capacidad total dentro del máximo de la motherboard.
5. Stock suficiente para una unidad de CPU, una de motherboard y la cantidad elegida del producto de RAM.

**Compatibilidad y disponibilidad son independientes.** Una combinación puede devolver `compatible: true` y `disponible: false` si faltan existencias. Una solicitud válida pero incompatible devuelve HTTP 200 con `errores` explicativos, no un error HTTP de formato. Un producto desconocido o inactivo devuelve 404; datos inválidos, IDs repetidos y campos adicionales como `precio` o `total` devuelven 400. Una ficha almacenada corrupta o un precio que se redondearía a cero centavos devuelve 409 para que se revise el catálogo.

El resultado contiene `alcance: "procesador_motherboard_memoria"`, `compatible`, `disponible`, `moneda`, `total`, `capacidadMemoriaGb`, `componentes`, `errores`, `advertencias` y `consultadoEn`. Cada línea incluye cantidad, precio unitario y subtotal. Los códigos técnicos son `FICHA_FALTANTE`, `TIPO_INCORRECTO`, `SOCKET_INCOMPATIBLE`, `MEMORIA_INCOMPATIBLE`, `FORMATO_INCOMPATIBLE`, `RANURAS_INSUFICIENTES` y `CAPACIDAD_EXCEDIDA`. Las advertencias distinguen `STOCK_INSUFICIENTE`, `DATOS_DEMOSTRACION` y `ALCANCE_BASICO`.

### Cotización y límites de esta primera versión

Los precios salen del catálogo actual; no se aceptan importes del cliente. SQL obtiene fichas, precios, estado y stock en una sola sentencia para compartir una misma vista. Se conserva el texto de `NUMERIC` y se calcula con centavos `BigInt`; el precio unitario se redondea a dos decimales, con los empates positivos hacia arriba, y luego se multiplica por la cantidad. El total es la suma de subtotales. Por ejemplo, `0.105` se cotiza como `"0.11"` por unidad. [PostgreSQL documenta los decimales exactos y el redondeo de NUMERIC](https://www.postgresql.org/docs/current/datatype-numeric.html).

Los importes de estos dos endpoints son **strings decimales con dos posiciones**, por ejemplo `"473000.00"`, para conservar precisión incluso si el total supera el entero seguro de JavaScript. El contrato anterior del CRUD de productos sigue devolviendo `precio` como número. La interfaz del armador formatea los strings sin convertirlos a flotantes ni recalcular el total.

La validación es orientativa y cubre únicamente las reglas indicadas según las fichas cargadas. No verifica listas de CPUs soportadas, chipset/versión de BIOS, QVL o velocidades de memoria, dimensiones, refrigeración, fuente, GPU, almacenamiento ni rendimiento. Una coincidencia de socket por sí sola no garantiza que un modelo funcione con cualquier motherboard de ese socket. No guarda configuraciones, reserva stock, crea pedidos ni confirma compras. Para persistencia de configuraciones o un carrito habrá que definir nuevas reglas y endpoints.

## Pruebas automatizadas

```powershell
npm test
```

Se usa el ejecutor de pruebas incluido en Node. Estas pruebas complementan la práctica con Postman:

- Configuración: puerto predeterminado/personalizado, clave ausente o insuficiente y puertos inválidos.
- HTTP: disponibilidad, listado, 404, registro, login, firma con la clave configurada, rechazo de escrituras sin token o con otra clave, y creación con un token válido.
- Validación: tipos incorrectos, límites, campos faltantes/desconocidos, IDs inválidos en todas las operaciones, PUT completo y PATCH parcial.
- Usuarios: email normalizado, duplicados con 409, política de contraseña, espacios significativos y acceso de cuentas anteriores.
- Errores: JSON mal formado, límite del cuerpo, codificación no soportada, rutas inválidas y fallas de lectura internas sin filtrar datos privados.
- Seguridad: usuario común/sin rol bloqueado en todas las escrituras, administrador permitido, rechazo de roles inyectados, usuarios eliminados y permisos modificados con un JWT anterior.
- JWT: formato Bearer, firma incorrecta, vencimiento, algoritmo distinto de HS256, ID inválido/ausente y expiración obligatoria.
- Login: éxitos que no consumen cuota, bloqueo con 429 y `Retry-After`, cabecera de IP falsificada sin efecto y vencimiento de la ventana mediante un reloj de prueba, sin esperar quince minutos.
- La prueba HTTP usa una copia temporal de `src`, archivos JSON de prueba y un puerto local disponible. Verifica que los archivos originales de productos y usuarios no cambien y elimina la copia al terminar.
- La suite `npm test` no lee `.env`: usa una clave exclusiva, selecciona JSON explícitamente y requiere permiso para conectarse a localhost.
- Importación: validación previa, detección de IDs/emails duplicados, conservación de hashes y rechazo de datos que no se podrían importar sin pérdida.

Las validaciones masivas usan una cuota alta dentro de su proceso de prueba para comprobar los errores de datos sin agotar el límite. La prueba específica del login usa una cuota baja y verifica el bloqueo real. Ninguna cambia el `.env` local ni requiere credenciales de PostgreSQL.

### Integración SQL

```powershell
npm run test:postgres
```

Este comando sí carga `.env` para conectarse al PostgreSQL instalado. Crea una base `backend_test_*` con un identificador aleatorio, ejecuta las migraciones/importación y prueba la API con datos ficticios. Al terminar cierra las conexiones y elimina únicamente esa base generada. No escribe en `tienda_backend`; necesita una cuenta con permiso de crear bases.

La integración comprueba importación/IDs/hashes, migraciones repetibles y checksum, CRUD y permisos, valores parametrizados, actualizaciones concurrentes, unicidad de email en registros concurrentes, cambio de roles y rollback de una importación que falla. Se verifica también que reimportar sobre tablas ocupadas se rechace sin sobrescribir datos. Desde la etapa 6 se ejecutan además los mismos siete casos de catálogo utilizados sobre JSON.

Para comprobar lo mismo sin usar las credenciales ni las instalaciones activas:

```powershell
npm run test:postgres:isolated
```

Este segundo comando usa los ejecutables de PostgreSQL para crear un servidor temporal ligado solo a `127.0.0.1`, con puerto libre y datos ficticios. Al finalizar lo detiene y elimina su carpeta. En Windows toma por defecto `C:/Program Files/PostgreSQL/19/bin`; si la instalación está en otra ubicación, indicar `PG_BIN_DIR`. El acceso sin contraseña de ese servidor es exclusivo del entorno temporal y no modifica la autenticación de las instalaciones existentes. Si no se puede detener, conserva la carpeta e informa el problema en lugar de borrarla mientras está en uso.

Verificación actual: **60 pruebas** generales y **32** de PostgreSQL, incluyendo gestión, catálogo y siete casos de armador compartidos entre JSON y SQL. Se prueban compatibilidad, kits/capacidad/ranuras, precios actuales, redondeo, totales grandes, conservación del stock, permisos de fichas y semillas repetibles. SQL comprueba además precisión NUMERIC que no cabe en un flotante JavaScript y restricciones de la tabla de fichas. `npm run test:backup` mantiene su prueba de respaldo/restauración, ahora con cinco migraciones, y revoca las sesiones restauradas.

La colección nueva del armador completó **13 solicitudes y 23 comprobaciones** por HTTP sobre PostgreSQL temporal, sin modificar stock. En la etapa 12 las otras cuatro colecciones completaron principal **34/77**, catálogo **12/24**, gestión **26/35** y límite **6/13**. Se usó un ejecutor local de sus scripts; no se abrió la aplicación Postman.

También se verificó el frontend en navegador: catálogo real de 25 productos, metadatos de detalle y recursos locales; en una copia aislada se crearon/renombraron categorías y un producto completo, se registraron entrada/salida de stock, se rechazó una salida mayor al saldo, se desactivó/reactivó conservando historial y se cerró sesión. El formulario de contraseña se comprobó con campos vacíos; el cambio efectivo y la revocación se verificaron por API en cuentas ficticias. Se revisaron escritorio y móvil, incluyendo ancho de 390 px, sin desbordamiento horizontal de la página ni errores de consola observados. Las tablas de administración e historial permiten desplazamiento interno. No se cambió la contraseña ni el stock de las cuentas/productos reales para QA. Son pruebas funcionales, no una auditoría exhaustiva de accesibilidad o seguridad.

```powershell
npm run test:backup
```

La prueba anterior requiere los ejecutables `pg_dump`/`pg_restore` y permiso para crear bases. Crea y elimina exclusivamente sus bases aleatorias y su dump de prueba; no restaura sobre `tienda_backend` ni borra los respaldos privados existentes.

## Registro de cambios

### Etapa 1 — Dependencias y configuración — 25/11/2026

**Problema inicial:** `package.json` declaraba Express 4 y bcryptjs 2, mientras el lockfile y la instalación local tenían Express 5 y bcryptjs 3. La clave JWT estaba escrita y duplicada en el código; el puerto estaba fijo.

**Qué se cambió y por qué:**

- Se alineó `package.json` con las versiones ya instaladas y comprobadas: Express 5.3.0, bcryptjs 3.0.3 y jsonwebtoken 9.0.3. Se regeneró el lockfile para permitir instalaciones reproducibles con `npm ci`.
- Se quitó nodemon del árbol de dependencias: no se utilizaba y Node ya ofrece `--watch`.
- Se marcó el paquete como privado para evitar publicarlo accidentalmente en npm y se definió Node 24.x como versión del proyecto.
- Se agregaron `npm start`, carga de `.env` y `npm test`.
- Se creó `src/config/env.js` como fuente única de configuración y se reemplazó la clave JWT escrita en las rutas y el middleware. Se generó una clave local nueva, invalidando los tokens anteriores.
- Se separó el arranque en `src/server.js`; `src/app.js` exporta Express para poder probarlo sin abrir siempre el puerto 3000. La separación completa en controladores, servicios y repositorios queda pendiente.
- Se agregó `.env.example`, se excluyeron secretos y carpetas temporales de Git, y se preparó la colección de Postman.
- Se conservaron las notas originales del curso al final de este documento y los datos locales existentes.

**Compatibilidad:** las rutas y los cuerpos de las respuestas existentes se mantienen. Para seguir usando las rutas protegidas, iniciar sesión y obtener un token nuevo. Desde esta etapa se inicia con `npm start` o `npm run dev`.

**Verificación:** instalación limpia con `npm ci --ignore-scripts`, árbol de dependencias coherente con `npm ls --depth=0` y cinco pruebas aprobadas con `npm test`. Se comprobó el arranque real mediante `npm start`, una respuesta HTTP 200 y el error de puerto ocupado con salida de código 1. Las nueve solicitudes y catorce comprobaciones de la colección se verificaron contra una copia temporal mediante HTTP y un ejecutor local de sus scripts. No se abrió la aplicación Postman; la guía permite repetir allí el recorrido. Los archivos originales de productos y usuarios quedaron intactos.

### Etapa 2 — Validaciones y errores uniformes — 25/11/2026

**Problema inicial:** la API aceptaba productos con nombres vacíos, precios negativos o no numéricos e IDs incompletos. Se podían registrar emails duplicados con espacios. Algunas entradas inválidas causaban errores 500 en HTML.

**Qué se cambió y por qué:**

- Se creó `src/validators/validaciones.js` para reutilizar las reglas de productos, IDs y credenciales sin agregar dependencias.
- Se actualizaron `src/routes/routesProductos.js` y `src/routes/routesAuth.js` para validar antes de leer/escribir datos. POST y PUT requieren todos los campos; PATCH solo modifica campos presentes y válidos.
- Se normalizan los emails al registrar, comprobar duplicados e iniciar sesión, incluyendo la comparación con registros anteriores. Un duplicado devuelve 409.
- Se incorporó el mínimo de ocho caracteres para registros nuevos y el máximo de 72 bytes de bcrypt para registro y login. Las contraseñas se conservan exactamente como se escribieron.
- Se agregaron `src/utils/ApiError.js` y `src/middlewares/errorHandler.js`. `src/app.js` conecta el manejador al final; las rutas y `authMiddleware.js` delegan allí los errores esperados.
- Se hicieron explícitos los límites de cuerpo de `100kb`; los errores del parser y las fallas internas también responden JSON sin exponer datos privados.
- Se agregó `tests/validaciones.test.js` con pruebas HTTP aisladas y se amplió la colección de Postman de 9 a 22 solicitudes.

**Compatibilidad:** los endpoints y respuestas exitosas se mantienen. Las entradas incorrectas antes aceptadas ahora devuelven 400; los precios deben enviarse como números JSON. Los emails duplicados pasan de 400 a 409 y todos los errores de autenticación usan `status: "error"` en minúsculas. El nuevo mínimo de contraseña solo rige para registros nuevos. No se migraron ni modificaron los datos actuales.

**Verificación:** 17 pruebas aprobadas con `npm test`, incluyendo los casos HTTP descritos arriba. Las 22 solicitudes y 51 comprobaciones de la colección ampliada pasaron por HTTP sobre una copia temporal, usando un ejecutor local de sus scripts; no se abrió la aplicación Postman. Los archivos originales de productos y usuarios permanecen intactos. También se verificó el diff sin errores de espacios.

### Etapa 3 — Permisos y protección del login — 25/11/2026

**Problema inicial:** cualquier cuenta registrada podía escribir productos, el middleware aceptaba esquemas distintos de Bearer y el login no limitaba intentos repetidos.

**Qué se cambió y por qué:**

- `rolesMiddleware.js` exige `admin` para POST, PUT, PATCH y DELETE de productos. El registro asigna siempre `usuario`; se mantiene la lectura pública.
- `authMiddleware.js` exige un esquema Bearer correcto, verifica únicamente HS256, requiere ID entero positivo y expiración, y comprueba que la cuenta siga existiendo. Los permisos salen de los datos actuales, sin confiar en el rol del JWT.
- Se distinguió autenticación inválida (401, con `WWW-Authenticate: Bearer` en las rutas protegidas) de permisos insuficientes (403). Un token antes rechazado con 403 ahora devuelve 401.
- El login agrega `data: { id, email, rol }` sin eliminar el campo `token`. El registro también informa el rol público de la cuenta; ninguna respuesta incluye el hash.
- Se agregó `scripts/cambiar-rol.js` y `npm run user:role` para elegir explícitamente un administrador local y poder quitarle permisos. No se cambió el rol de ninguna cuenta existente durante la implementación.
- Se extrajeron la lectura/escritura de usuarios a `usuariosRepository.js` para compartirlas entre autenticación, permisos y el comando. Es el primer repositorio; la separación completa en controladores y servicios queda para la próxima etapa.
- Se agregó `express-rate-limit` 8.7.5 y su lockfile, con cinco fallos de login por IP en quince minutos, contadores en memoria, logins exitosos descontados y respuesta 429 en JSON.
- `config/env.js` valida las variables opcionales de cuota/ventana; `.env.example` muestra los valores predeterminados. El `.env` privado existente no se sobrescribió.
- Se amplió Postman a 31 solicitudes principales, un environment vacío para credenciales locales y una colección independiente de seis solicitudes para agotar la cuota al final de la práctica. Se ignoran los environments reales de Postman en Git.
- Se actualizaron las pruebas de las etapas anteriores y se agregaron pruebas de seguridad y límite de login con datos temporales.

**Compatibilidad y preparación manual:** las escrituras ahora requieren `admin`; los usuarios anteriores sin rol se consideran comunes. Registrar una cuenta o elegir una existente y asignarle el rol mediante el comando local antes de ejecutar la colección principal. No se promueve a ningún usuario automáticamente. Los tokens HS256 anteriores que tengan ID válido y expiración siguen sujetos al rol actual de su cuenta.

**Verificación:** instalación limpia mediante `npm ci --ignore-scripts`, árbol coherente con `npm ls --depth=0` y 27 pruebas aprobadas con `npm test`. La colección principal pasó sus 31 solicitudes y 71 comprobaciones; la colección de límite pasó sus seis solicitudes y 13 comprobaciones. Se ejecutaron por HTTP sobre copias temporales con un ejecutor local de scripts, sin abrir Postman. El environment de ejemplo quedó sin credenciales, el diff no tiene errores de espacios y los datos originales permanecieron intactos.

### Etapa 4 — Separación por capas — 25/11/2026

**Problema inicial:** las rutas todavía mezclaban HTTP, validación, hashing, reglas de usuarios/productos y lectura/escritura de archivos. El middleware y el comando de roles dependían directamente del formato JSON.

**Qué se cambió y por qué:**

- `routesAuth.js` y `routesProductos.js` quedaron con declaraciones de rutas y middlewares.
- Se agregaron controladores HTTP de autenticación y productos, servicios de autenticación/productos/usuarios y repositorios con una interfaz por entidad.
- Los servicios conservan las validaciones, respuestas públicas y reglas existentes; no reciben objetos Express. Los repositorios no construyen respuestas HTTP.
- El middleware de autenticación consulta la cuenta actual mediante `usuariosService`; el comando de roles comparte ese servicio y carga el almacenamiento seleccionado desde `.env`.
- Se pasó bcrypt a su API asíncrona y se preservó la unicidad al registrar cuentas simultáneamente.
- Los repositorios JSON generan IDs desde el máximo actual, sin depender del orden de los registros. Permanecen para las prácticas y pruebas locales sin SQL.

**Compatibilidad:** los endpoints, estados y cuerpos HTTP se mantienen. La misma colección de Postman sirve para ambos almacenamientos; no se cambia la clave JWT ni se asignan nuevos roles automáticamente.

**Verificación:** 33 pruebas de regresión/validación aprobadas, incluidas las pruebas de etapas anteriores y el registro concurrente del mismo email. La colección principal mantuvo sus 31 solicitudes sin cambiar el contrato.

### Etapa 5 — PostgreSQL e importación — 25/11/2026

**Problema inicial:** la base `tienda_backend` todavía no existía y el backend usaba JSON como persistencia. Se necesitaban consultas SQL, integridad y una migración que conservara los datos del curso.

**Qué se cambió y por qué:**

- Se agregó `pg` 8.23.1 y su lockfile, `config/database.js`, un pool de hasta cinco conexiones y repositorios PostgreSQL con consultas parametrizadas.
- Se agregó `database/migrations/001_initial.sql` con tablas `productos`/`usuarios`, columnas identity, límites de datos e índice único de email normalizado. `schema_migrations` registra las aplicaciones de esquema.
- Se crearon los comandos `db:create`, `db:check`, `db:migrate` y `db:import-json`, con mensajes que no muestran las credenciales. La plantilla documenta `STORAGE_DRIVER` y las variables `PG*`.
- Se validan todos los JSON de origen antes de escribir; la importación exige tablas vacías, conserva IDs/hashes/roles, asigna el rol común a cuentas anteriores sin rol y ajusta las secuencias. Las inserciones y el ajuste de identity se ejecutan en una transacción.
- Se prepararon pruebas SQL con bases temporales y un comando opcional que levanta su propio PostgreSQL aislado. El test de rollback provoca una falla únicamente en tablas ficticias de prueba.
- Se corrigieron las comillas de la contraseña privada para conservar el carácter `#`. La credencial quedó únicamente en `.env`; no se incorporó a fuentes, documentación ni ejemplos.
- Se creó la base local en el puerto 5433, se aplicó la migración y se importaron diez productos y un usuario. Después se activó `STORAGE_DRIVER=postgres` y se verificó que ambos JSON originales siguieran iguales.
- El arranque comprueba conexión/tablas antes de abrir HTTP y cierra el pool al finalizar. Los errores de PostgreSQL continúan pasando por el manejador JSON genérico.

**Compatibilidad:** la API mantiene IDs numéricos y precios numéricos. Los textos/emails importados se normalizan según las reglas ya existentes. Las nuevas escrituras y el comando de roles actúan sobre PostgreSQL. Los JSON se conservan como origen de la importación y no se sincronizan; volver a JSON seleccionaría esa versión anterior. Los tokens con IDs/expiración válidos siguen sujetos al usuario y rol actuales.

**Verificación:** nueve pruebas SQL aprobadas sobre un servidor aislado y sobre la instalación real usando bases `backend_test_*`; 33 pruebas generales aprobadas; las dos colecciones completaron 37 solicitudes y 84 comprobaciones por HTTP sobre bases temporales. Se arrancó el backend real con el `.env` local y se obtuvo HTTP 200 en la raíz y el catálogo de diez productos desde PostgreSQL. Los procesos y bases temporales se cerraron; no se usaron datos reales para probar operaciones de escritura.

### Etapa 6 — Consultas del catálogo — 25/11/2026

**Problema inicial:** el listado devolvía todos los productos y no permitía buscar, combinar filtros ni solicitar páginas. La interfaz habría tenido que descargar el catálogo completo.

**Qué se cambió y por qué:**

- `validators/consultaCatalogo.js` centraliza el contrato de consulta, sus límites y la normalización española; rechaza parámetros desconocidos y repetidos.
- Se ampliaron controlador, servicio y ambos repositorios de productos para filtrar, ordenar y paginar, preservando `data` y agregando `paginacion`.
- Se agregó la ruta pública de categorías antes de `/:id`, con cantidades agrupadas y valores normalizados para los filtros.
- El repositorio SQL usa parámetros para los valores, orden permitido y comodines escapados. Conteo y resultados comparten una sentencia.
- Se agregó y aplicó `002_catalogo_indices.sql` sin modificar la migración inicial ni los productos existentes. Las instalaciones anteriores deben ejecutar `npm run db:migrate`; no repetir la importación.
- `helpers/catalogCases.js` prueba el mismo contrato sobre JSON y PostgreSQL, incluyendo acentos, filtros combinados, desempates, páginas vacías, comodines y entradas inválidas. Se agregó la colección pública de catálogo de Postman.

**Compatibilidad:** el límite predeterminado pasa a doce resultados. Los consumidores de `data` siguen recibiendo un array, pero deben recorrer las páginas para obtener un catálogo mayor. Las escrituras y los IDs conservan su contrato.

**Verificación:** siete casos compartidos aprobados en ambos almacenamientos, dentro de las suites actuales de 43 y 16 pruebas. Las doce solicitudes de catálogo y sus 24 comprobaciones pasaron por HTTP sobre PostgreSQL temporal. La migración quedó registrada en la base local; los diez productos originales se conservaron.

### Etapa 7 — Frontend GEB Hardware y autenticación visual — 25/11/2026

**Problema inicial:** el backend solo se podía recorrer mediante herramientas HTTP. Se necesitaba una interfaz sencilla para probar sus funciones, con catálogo profesional, acceso y administración.

**Qué se cambió y por qué:**

- Se agregó `public/catalogo/` con HTML, CSS y módulos JavaScript separados para interfaz, solicitudes y presentación. Se eligió JavaScript nativo para aprovechar Express y mantener un único proceso sin compilación adicional.
- Se incorporaron búsqueda, categorías, precios, orden, páginas, detalle y estados de carga/error/vacío conectados a la API real.
- Se agregaron registro, login, cuenta actual, salida y restauración de sesión por pestaña. La nueva ruta `GET /api/auth/me` devuelve solo los datos públicos actuales de una cuenta autenticada.
- El panel administrador permite POST, PUT, PATCH de precio y DELETE con confirmación. La API conserva la validación y autorización en todas las operaciones.
- `app.js` sirve únicamente la carpeta pública bajo `/catalogo`, conserva la raíz JSON y agrega CSP con recursos del mismo origen, `nosniff` y política de referencia. El frontend escapa los textos antes de insertarlos en plantillas HTML.
- Se reemplazó la propuesta de marca Nexo por **GEB HARDWARE**, usando los PNG proporcionados por el propietario, azul/turquesa y tipografía local. No se editaron los recursos del proyecto original de Soluciones Digitales.
- Se crearon ilustraciones locales de hardware y se conservó la licencia de Manrope. No se contrató hosting ni se publicó la web.
- Por indicación expresa del propietario se registró su cuenta de prueba y se le asignó `admin` con el comando local. No hay contraseña ni administrador predeterminados en fuentes, README o environment de ejemplo.
- Se agregaron pruebas HTTP del frontend y de `/auth/me`, y tres solicitudes de sesión a la colección principal de Postman, que ahora tiene 34.

**Verificación:** 43 pruebas generales y 16 SQL aprobadas; colección principal de 34 solicitudes/76 comprobaciones aprobada sobre base temporal. Se probaron los recorridos de interfaz en navegador y las vistas de escritorio/móvil; se guardaron capturas en `docs/previews/`. Las escrituras de QA usaron datos ficticios aislados y se limpiaron al terminar. La única cuenta real agregada es la solicitada por el propietario; el catálogo real sigue teniendo diez productos.

### Etapa 8 — Productos completos y baja reversible — 25/11/2026

**Problema:** el producto solo tenía nombre, categoría y precio; borrar un registro eliminaba su continuidad.

**Cambios:** migración 003 con descripción, marca, SKU único, ilustración, estado, stock y fechas; validación de nuevos campos; proyección pública común en ambos repositorios; formularios y detalle ampliados. DELETE pasa a desactivar y PATCH permite reactivar. Se preservan los IDs anteriores y el contrato básico, agregando propiedades. El SKU sigue reservado cuando el producto se desactiva.

**Verificación:** metadatos, SKU duplicado, campos inválidos, consulta protegida de inactivos, conservación de saldo e historial y reactivación comprobados por HTTP en JSON/SQL. El alta completa y la baja/reactivación se recorrieron en el navegador con un producto ficticio.

### Etapa 9 — Categorías relacionadas — 25/11/2026

**Problema:** las categorías se repetían como texto y podían divergir entre productos.

**Cambios:** la misma migración 003 crea `categorias`, agrupa variantes anteriores y asigna `productos.categoria_id` con FK e índice. El nombre sale de la relación. Se agregaron repositorio/servicio/controlador/rutas de categorías, validación y el gestor visual para crear/renombrar. Los nombres anteriores en cuerpos de producto siguen aceptados para compatibilidad; el frontend usa IDs.

**Verificación:** duplicados con acentos/mayúsculas devuelven 409, IDs inexistentes o incoherentes devuelven 400, usuarios comunes no administran categorías y el renombre se refleja en los productos. Los mismos casos pasaron sobre SQL y JSON; se creó y renombró una categoría ficticia en la interfaz.

### Etapa 10 — Stock con movimientos — 25/11/2026

**Problema:** no había inventario ni forma de conocer el motivo de un cambio de cantidad.

**Cambios:** tabla `movimientos_stock`, FKs e índices, validación y endpoints de consulta/registro para administradores. Cada operación conserva actor, fecha, tipo, cantidad, motivo y saldos. SQL bloquea el producto y confirma movimiento/saldo en una transacción; JSON los guarda juntos en un archivo privado. El frontend agrega Stock, formulario y tabla paginada. No hay escritura directa de saldo en el CRUD ni edición de movimientos por API.

**Verificación:** entrada, salida, rechazo sin stock y rollback, dos salidas simultáneas de una sola unidad y conservación del historial al desactivar/reactivar. Pruebas compartidas de JSON/SQL y recorrido visual con entrada de cinco, salida fallida de seis y salida válida de dos, conservando saldo tres. Los productos reales quedaron con stock inicial cero.

### Etapa 11 — Sesiones revocables y cambio de contraseña — 25/11/2026

**Problema:** borrar el JWT del navegador no invalidaba una copia y no existía cambio de contraseña.

**Cambios:** migración 004 con sesiones persistidas por hash de `jti`, expiración y revocación. Login crea sesiones vinculadas al hash actual de contraseña; el middleware requiere firma válida, usuario actual y sesión vigente. Logout revoca la sesión indicada; cambio de contraseña verifica la actual, guarda bcrypt y revoca todas de forma atómica. Se agregó límite de intentos compartido, formularios de cuenta y salida con reintento ante fallas de red. Se mantuvo Bearer para Postman.

**Compatibilidad:** iniciar sesión otra vez; los JWT anteriores sin sesión registrada ya no dan acceso. No se modificaron claves ni roles reales. No se añadieron cookies ni recuperación por email.

**Verificación:** sesiones distintas por login, token firmado sin sesión rechazado, logout de una sesión sin afectar otra, errores de clave actual/política de clave nueva, revocación de todas y login con contraseña nueva. Las contraseñas se cambiaron solo en cuentas ficticias mediante las pruebas HTTP. En la interfaz se comprobaron salida, restauración y errores del formulario vacío.

### Etapa 12 — Datos compartibles, 25 productos y respaldos — 25/11/2026

**Problema:** los JSON de origen estaban mezclados con datos versionados, el catálogo tenía diez productos y faltaba un procedimiento de respaldo verificable.

**Cambios:** se creó un dump privado antes de migrar la base local y se conservaron ambos JSON anteriores en `.backups/legacy-json/`. El modo JSON pasa a `.local-data/`, ignorado por Git; el ejemplo de usuarios quedó vacío. Se agregó una semilla de 25 productos y `db:seed`, que preserva los productos/cuentas existentes y evita duplicados por SKU. Se cargaron 15 productos en PostgreSQL, manteniendo los diez anteriores y las dos cuentas. Se crearon doce nuevas ilustraciones SVG locales para los tipos agregados.

`db:backup` usa pg_dump custom; `db:restore` crea un destino aleatorio nuevo, restaura sin sobrescribir y revoca las sesiones restauradas. Se documentaron permisos, ubicación de ejecutables, verificación con pgAdmin y límites del respaldo manual. La nueva colección de gestión agrega 26 solicitudes de Postman; las colecciones anteriores reflejan la baja reversible y categorías vacías.

**Verificación:** seed repetido sin duplicados ni sobrescritura de datos, JSON y SQL aislados; dump/restauración con conservación del original y sesiones restauradas revocadas. Pruebas actuales: 51 generales, 23 SQL y una de respaldo; cuatro colecciones con 78 solicitudes/149 comprobaciones. Las escrituras visuales de QA quedaron en una copia aislada que se cerró y limpió. No se publicaron archivos ni se contrató ningún servicio.

### Etapa 13 — Armador básico de PC — 26/11/2026

**Problema:** el catálogo no tenía características estructuradas para relacionar procesador, motherboard y memoria. Comparar nombres o categorías no permite comprobar compatibilidad.

**Cambios y archivos:** se agregó `005_armador_pc.sql` con una ficha opcional por producto y restricciones por tipo; `validators/especificaciones.js` valida fichas y selección; los repositorios de productos guardan/consultan fichas con el producto y el importador también las conserva. Se agregaron repositorios, servicio, controlador y rutas de configuraciones, más `utils/importes.js` para cotizar mediante centavos BigInt. Los endpoints son públicos y de solo lectura sobre inventario.

El servicio comprueba tipo de componente, socket, generación/formato de RAM, capacidad y ranuras. Devuelve compatibilidad separada de disponibilidad, errores útiles y advertencias de alcance/demostración. Consulta los precios actuales del servidor y devuelve importes decimales como texto; no acepta precios del cliente ni reserva stock.

Se agregó `db:seed:armador`, con seis fichas de ejemplo y tres productos nuevos. Se respaldó la base real, se aplicó la quinta migración y se conservó el contenido de los 25 productos anteriores, sus saldos y las dos cuentas; el catálogo quedó con 28 productos y stock real cero. La semilla no reemplaza fichas existentes y se probó su repetición en ambos almacenamientos.

En `public/catalogo/` se agregaron `armador.js` y `fichas.js`, acceso desde el catálogo y un formulario administrativo por tipo de componente. La UI muestra la respuesta del backend y descarta resultados anteriores al cambiar la selección. Se conservaron la identidad GEB y los textos personalizados del catálogo existentes al comenzar esta etapa.

**Verificación:** 60 pruebas generales, 32 SQL y una de respaldo aprobadas; colección de Postman del armador con 13 solicitudes/23 comprobaciones. En navegador se probaron selección incompleta, combinación válida, socket y RAM incompatibles, tres kits que exceden límites, edición de socket inválido/válido y vistas de escritorio/móvil (390 px) sin desbordamiento horizontal ni errores de consola observados. Las escrituras de QA se hicieron en una copia con datos ficticios y se limpiaron. La base real mostró compatibilidad básica correcta junto con faltantes de stock. Se guardaron capturas de la copia de QA en `docs/previews/geb-armador-escritorio.jpg` y `geb-armador-mobile.jpg`.

**Límites:** es una validación básica de CPU, motherboard y un modelo de RAM. No se implementó persistencia de configuraciones, carrito, pedidos, reservas ni verificación de BIOS/QVL/velocidades, fuente, gabinete o refrigeración.

## Próximas etapas

1. Documentación OpenAPI/Swagger UI y pruebas automáticas en GitHub Actions.
2. Pruebas de navegador automatizadas y adopción gradual de TypeScript.
3. Recuperación de contraseña, refresh tokens o cookies según el alcance que se elija.
4. Fotografías reales, configuraciones guardadas y ampliación del armador a otros componentes según fichas verificadas.

El modo JSON alternativo usa archivos síncronos privados y está pensado para un solo proceso; PostgreSQL y bcrypt son asíncronos. El limitador comparte login/cambio de contraseña y conserva contadores por proceso. La configuración SQL sigue siendo de desarrollo local. Los respaldos son manuales y locales; quedan pendientes automatización/retención, copia externa y preparación operativa del despliegue. Recuperación por email, fotografías subidas, carrito, pedidos y pagos todavía no están implementados; el armador cubre únicamente las reglas básicas documentadas.

Al completar cada etapa, agregar fecha, problema, archivos afectados, motivo del cambio, pasos de Postman, resultados de pruebas y pendientes. Registrar como completado únicamente lo implementado y verificado.

## Apuntes originales del curso

Se conservan a continuación las notas previas, incluidas las ideas pendientes; no son una lista de funciones ya implementadas.

```text
librerias:
express
bcryptjs
jsonwebtoken

//modularizar (que el server sea solo server)
//agregar Funciones features
//constole de IP para peticiones (bots) input(invisible)
//se puede borrar usuario(solo el id)
//cambiar contraseña
//recurpera contraseña
//Crear una base de datos
//cookie http only


### CRUD TIENDA DE PRODUCTOS ELECTRONICOS ###

# 1) configurar el entorno de desarrollo y crear carpetas del proyecto.

CRUD-TIENDA
|-> (node_modules)
|-> (src)
|     |-> (data)
|           |-> productos.json
|     |-> (routes)
|           |-> routesProductos.js
|     |
|     |-> app.js
|
|-> .gitignore
|-> package.json
|-> packege-lock.json
|-> README.md

# 2) agregamos productos a nuestro productos.json
creamos un array [] y dentro de ese array vamos a tener productos que los creamos mediante objetos {}
nuestro producto.json va a tener ID, nombre, categoria y precio

# 3) creamos las funciones leerProductos y guardarProductos

# 4) GET para todos los productos y GET para cada ID
usamos router.get('/') para que nos devuelva todos los usuarioos
usamos router.get('/:id') para que nos devuelva el ID
|-> manejo de errores
            |-> si no se encuentra el ID
            |-> si no se encuentra el productos
            |-> y finalmente si se encuentra
```
