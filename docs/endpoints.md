# Endpoints de GEB Hardware

Edición del 02/12/2026. Inventario de 42 operaciones, derivado de OpenAPI 1.7.0 y contrastado con las rutas. Los ejemplos usan IDs ficticios y deben ajustarse al catálogo. No contiene credenciales.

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
