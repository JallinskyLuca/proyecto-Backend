# Guion de presentación — GEB Hardware

Edición actualizada del 02/12/2026. Duración orientativa: 12–15 minutos. Preparar la demo antes de empezar y usar datos de prueba propios.

## Preparación

1. Ejecutar la instalación del README y comprobar la conexión con `npm run db:check`. Usar datos propios de demostración.
2. Tener una cuenta común y una cuenta promovida a administrador por CLI. No mostrar el `.env`, contraseñas, tokens ni hashes durante la exposición.
3. Abrir catálogo, Swagger y el diagrama de `arquitectura.md`. Preparar Postman con la colección manual y sus variables privadas; no hay scripts de tests.
4. Verificar que las semillas estén cargadas. No hace falta inventario previo: se puede mostrar la entrada de stock durante la demo.
5. Usar un SKU nuevo para el producto de la exposición; la baja lógica conserva el anterior y no libera su SKU.

## 1. Problema y alcance — un minuto

«GEB Hardware permite consultar productos de informática y electrónica y administrarlos con permisos. Incluye inventario con historial y un armador ampliado que valida fichas y cotiza desde el backend».

Explicar que se ejecuta localmente, con datos ilustrativos y herramientas gratuitas. Se procesa una compra simulada únicamente en la demo aislada, sin dinero real.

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

Usar el ejemplo Oficina con cooler incluido: mostrar el costo cero del cooler y comprobar los demás componentes. Cambiar a un CPU sin cooler y elegir uno separado. Mostrar un gabinete o fuente incompatible y un dato desconocido para distinguir conflicto de información faltante. Guardar una configuración en Mis PCs y compararla con otra.

Mostrar que `POST /api/configuraciones/validar` recibe IDs y cantidad; el cliente no envía el total. Una combinación incompatible responde **200** con `compatible:false`: la consulta fue válida y el resultado contiene los problemas. Los perfiles de demostración no certifican un montaje real.

## 7. Carrito, pedido y reserva — dos minutos

Agregar un producto de la demo al carrito, cambiar cantidad y explicar el precio del servidor. Confirmar un pedido propio y mostrar reserva/vencimiento. Explicar versión, revisión de precios y clave idempotente. Cancelar una reserva libera disponibilidad sin una salida física. No usar la base principal para pagos.

## 8. Pago sandbox y comprobante — dos minutos

Mostrar la evidencia del pedido 46 ya acreditado: notificación auténtica 200, confirmación automática, una salida y reserva consumida. Abrir su comprobante PDF y explicar copia histórica/precio actual de cotización. No depender de un nuevo pago durante la exposición: el sandbox puede tardar. Explicar que status=approved en una URL no autoriza inventario.

## 9. Comprobaciones y cierre — un minuto

Mostrar una solicitud en Postman y la misma operación en Swagger: método, URL, cuerpo JSON y código de respuesta. Explicar un caso correcto y un rechazo, por ejemplo una salida sin stock o una escritura sin permisos.

Cerrar con el recorrido ya implementado: catálogo/armador, cuenta, carrito, reserva, aprobación verificada y PDF. Señalar los límites reales de la demo y la revisión de seguridad, sin presentarla como tienda comercial certificada.

## Preguntas para preparar

| Pregunta | Idea para responder |
| --- | --- |
| ¿Por qué PostgreSQL? | Relaciones, restricciones, transacciones y bloqueo para inventario |
| ¿Por qué no un rol dentro del JWT? | El servidor consulta el rol actual, para que una degradación tenga efecto inmediato |
| ¿Cómo funciona logout con JWT? | Revoca la sesión persistida; la firma y expiración solas no resuelven logout |
| ¿El armador es solo frontend? | La API valida las reglas y cotiza; la UI muestra opciones y resultados |
| ¿Cómo evitan errores de dinero? | El armador calcula centavos con BigInt y devuelve decimales como texto |
| ¿Por qué no microservicios? | El alcance actual se resuelve con un monolito organizado y transacciones locales |
| ¿Qué falta para una tienda real? | Recuperación de cuenta, facturación/envíos, infraestructura, conservación, observabilidad y requisitos comerciales/legales; pedidos/reservas/pagos sandbox ya existen |

## Material de estudio

Consultar el [manual completo](guia-proyecto.md), el [catálogo de 42 endpoints](endpoints.md) y las [74 preguntas de defensa](defensa-proyecto.md). Para cada respuesta ubicar un archivo y una evidencia. Los PDF finales están en output/pdf.
