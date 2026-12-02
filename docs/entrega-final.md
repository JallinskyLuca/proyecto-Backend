# Cierre de entrega y material para presentar

Fecha: 02/12/2026. Proyecto educativo local, sin cobros reales. Esta página distingue comprobaciones ejecutadas, material preparado y escenarios externos pendientes.

## Material de estudio

- [Manual técnico](guia-proyecto.md): alcance, tecnologías, decisiones, arquitectura, datos, seguridad, pagos y responsabilidad/dependencias de cada archivo propio.
- [42 operaciones HTTP](endpoints.md): acceso, recorrido interno, parámetros, cuerpos, ejemplos y respuestas.
- [Guía de defensa](defensa-proyecto.md): 74 preguntas razonadas, siete ejercicios de rastreo, glosario y plan de estudio.
- [Presentación de 12–15 minutos](presentacion.md): demostración ordenada y alternativas cuando el sandbox tarda.
- PDF del manual y de defensa en `output/pdf/`, con marca GEB, índice, tipografía incrustada, tablas y páginas revisadas. El README enlaza ambos.

## Recorrido final ejecutado

En la base aislada se creó una cuenta y un producto temporales, sin usar credenciales personales. Se comprobó registro, login, rechazo 403 antes de promover el rol, creación administrativa y lectura del rol actualizado. Una entrada de cinco unidades y una salida de dos dejaron tres; intentar retirar cuatro devolvió 409. El carrito rechazó una versión antigua; la confirmación repetida con la misma clave devolvió el mismo pedido. Se canceló esa reserva y logout invalidó la sesión. La cuenta, producto, movimientos y pedido temporales se retiraron por sus IDs después de comprobarlos.

En el navegador integrado se revisaron catálogo, armador y carrito a 320/375 píxeles, sin ancho horizontal adicional; se comprobó selección DDR5 y motherboard de esa plataforma. También se inició sesión con el administrador temporal y se revisó su pantalla móvil a 375 píxeles. Se vació la selección visitante de revisión, se cerró la sesión y se restableció el tamaño del navegador. No se modificó la cuenta ni el carrito personal del propietario.

La colección de Postman contiene 42 solicitudes manuales y un entorno de ejemplo sin secretos. Postman no apareció en el inventario de aplicaciones disponibles durante esta revisión: **no se afirma haber ejecutado estas solicitudes desde su interfaz**. Se verificaron el contrato y recorridos HTTP contra la API; para exponer, importar los dos JSON de `postman/`, completar el entorno privado y seguir `presentacion.md`. No hay Runner con aserciones ni suite permanente de tests, según el alcance pedido.

## Pagos: evidencia y pendiente real

| Caso | Resultado observado | Inventario |
| --- | --- | --- |
| Pedido demo 34 | Acreditado; conciliación autenticada; comprobación controlada de notificación duplicada | Una salida de una unidad |
| Pedido demo 45 | Proveedor en processing/in_process; reserva vencida localmente | Cero salidas |
| Pedido demo 46 | processed/accredited; Webhook auténtico 200, evento 20 procesado en un intento; confirmación automática y comprobante PDF | Una salida de una unidad |

La comprobación posterior conservó el stock físico del producto 20 en ocho. Descargar el PDF no volvió a descontar. El vencimiento del pedido 45 no cancela el pago remoto: si después se acredita, el sistema requiere revisión, sin consumir automáticamente otra unidad.

**Falta completar un rechazo definitivo observado en el checkout real de prueba.** El intento OTHE quedó en procesamiento y no se presenta como rechazado. El escenario específico CONT tampoco se declara ejecutado; sí existe evidencia externa de procesamiento mediante el pedido 45. Rechazo, importes incorrectos, duplicados y otros fallos se comprobaron con respuestas controladas del SDK; consultar [evidencia de pagos](pagos-mercadopago.md) y [seguridad](seguridad-owasp.md).

Para el cierre externo se prepara otro pedido independiente y una tarjeta ficticia de rechazo. La pantalla final se deja para la acción manual del propietario. No repetir los pedidos 45/46 ni fabricar una aprobación/rechazo mediante SQL. Un nuevo intento externo tiene reserva limitada; si vence, se revisa su estado antes de crear otro.

Se creó el pedido demo **49**, por **4500.00 ARS**, para el escenario FUND. Al documentarlo el checkout estaba creado y el pago **sin ejecutar**; su resultado no se cuenta como rechazo aprobado. Las sesiones de la cuenta GEB temporal de pagos se revocaron y se retiraron email, contraseña y token de sus cuatro contextos locales de QA. Se conservaron IDs y evidencia; no se borraron pedidos acreditados ni sus movimientos. Los entornos privados necesarios para ejecutar la app siguen locales e ignorados.

## Cómo defenderlo con claridad

La revisión de sintaxis pasó en los 110 archivos JavaScript propios. Se comprobaron sus importaciones locales, las referencias internas de OpenAPI y sus 42 operationId únicos. La colección manual contiene 42 solicitudes y cero scripts. Los enlaces locales Markdown existen y el análisis de 161 archivos de texto publicables no encontró los valores privados actuales de los entornos. Esto reduce errores de entrega; no equivale a una auditoría absoluta de todo el historial de Git.

`npm audit --omit=dev` reportó cero vulnerabilidades conocidas. Los 77 folios de los dos libros se renderizaron e inspeccionaron; no se detectaron caracteres fuera de márgenes ni glifos de reemplazo. Los 110 nombres de archivos JavaScript están presentes en el manual y el texto de ambos PDF no contiene los secretos privados actuales.

Estudiar primero el recorrido `app → router → middleware → controller → service → repository → PostgreSQL`. Después seguir login, stock y armador; por último, carrito/reservas, Webhooks y PDF. Para cada decisión explicar el problema, el mecanismo elegido, el archivo responsable y un límite concreto.

No hace falta memorizar los 110 archivos JavaScript. Sí ubicar el módulo y poder seguir una solicitud. El manual los inventaría para consultar detalles. Presentar una API propia con 42 operaciones, una integración externa de pagos y un frontend consumidor; no confundir cantidad de endpoints con cantidad de APIs.

La entrega contiene código, semillas, migraciones, recursos locales, Swagger, Postman manual y documentación. Secretos, bases privadas, logs, backups, dependencias y herramientas temporales quedan fuera de Git. Publicar el repositorio no publica ni habilita una tienda comercial: recuperación de cuenta, facturación, envíos, operación e infraestructura definitiva siguen fuera del alcance educativo.
