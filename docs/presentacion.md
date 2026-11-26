# Guion de presentación — GEB Hardware

Duración orientativa: 8–10 minutos. Preparar la demo antes de empezar y usar datos de prueba propios.

## Preparación

1. Ejecutar la instalación del README y las pruebas. Comprobar que la base elegida sea la de demostración.
2. Tener una cuenta común y una cuenta promovida a administrador por CLI. No mostrar el `.env`, contraseñas, tokens ni hashes durante la exposición.
3. Abrir catálogo, Swagger y el diagrama de `arquitectura.md`. Preparar Postman si se quiere mostrar su Runner.
4. Verificar que las semillas estén cargadas. No hace falta inventario previo: se puede mostrar la entrada de stock durante la demo.
5. Usar un SKU nuevo para el producto de la exposición; la baja lógica conserva el anterior y no libera su SKU.

## 1. Problema y alcance — un minuto

«GEB Hardware permite consultar productos de informática y electrónica y administrarlos con permisos. Incluye inventario con historial y un armador básico que valida compatibilidad y cotiza desde el backend».

Explicar que se ejecuta localmente, con datos ilustrativos y herramientas gratuitas. No se procesa una compra.

## 2. Arquitectura y base — un minuto

Mostrar el diagrama por capas y las relaciones SQL. Explicar Repository con un ejemplo: los servicios conservan las reglas y el adaptador decide cómo leer y guardar datos. Mencionar FK, SKU único y migraciones.

## 3. Catálogo — un minuto

Buscar un producto, combinar categoría y precio, cambiar el orden y la página. Mostrar en Swagger el mismo `GET /api/productos` y su `paginacion`: los resultados filtrados se calculan en la API.

## 4. Auth y permisos — dos minutos

Ingresar como usuario común y mostrar la cuenta. Probar una escritura en Swagger con ese token y observar **403**. Una escritura sin token responde **401**. Explicar que ocultar botones en la UI no es la autorización: la API controla cada operación.

Ingresar con el administrador. No usar contraseñas reales en capturas ni guardar el token en la documentación.

## 5. Producto e inventario — dos minutos

1. Crear un producto de demostración con SKU único.
2. Registrar una entrada de cinco unidades con un motivo.
3. Registrar una salida de dos y consultar el historial: stock anterior, resultante y actor.
4. Intentar retirar más de las tres restantes: mostrar **409** y comprobar que el stock y el historial no cambiaron.
5. Desactivar el producto: desaparece del catálogo público. Con el administrador, incluir inactivos y reactivarlo.

Explicar la transacción y el bloqueo de la fila. El error representa una regla de negocio protegida en el servidor.

## 6. Armador — dos minutos

Seleccionar CPU AM4, motherboard AM4/DDR4 y RAM DDR4. Mostrar total, advertencias y disponibilidad. Cambiar a motherboard AM5 o RAM DDR5 para obtener errores concretos.

Mostrar que `POST /api/configuraciones/validar` recibe IDs y cantidad; el cliente no envía el total. Una combinación incompatible responde **200** con `compatible:false`: la consulta fue válida y el resultado contiene los problemas. Los perfiles de demostración no certifican un montaje real.

## 7. Pruebas y cierre — un minuto

Mostrar los resultados de las pruebas y el workflow de GitHub Actions. Distinguir una ejecución local de una ejecución visible en GitHub. Explicar que las pruebas SQL crean y eliminan bases temporales.

Cerrar con una evolución concreta: guardar configuraciones por usuario; más adelante, pedidos y reserva de stock en una transacción. Las herramientas actuales ya permiten desarrollar esos casos de uso sin sumar un servicio pago.

## Preguntas para preparar

| Pregunta | Idea para responder |
| --- | --- |
| ¿Por qué PostgreSQL? | Relaciones, restricciones, transacciones y bloqueo para inventario |
| ¿Por qué no un rol dentro del JWT? | El servidor consulta el rol actual, para que una degradación tenga efecto inmediato |
| ¿Cómo funciona logout con JWT? | Revoca la sesión persistida; la firma y expiración solas no resuelven logout |
| ¿El armador es solo frontend? | La API valida las reglas y cotiza; la UI muestra opciones y resultados |
| ¿Cómo evitan errores de dinero? | El armador calcula centavos con BigInt y devuelve decimales como texto |
| ¿Por qué no microservicios? | El alcance actual se resuelve con un monolito organizado y transacciones locales |
| ¿Qué falta para una tienda real? | Pedidos, reserva, pagos, recuperación de cuenta, despliegue y revisión operativa |
