# PDF profesional de GEB Hardware

Implementado el **02/12/2026**, etapa 4 del [plan](plan-carrito-pagos-pdf-seguridad.md). Generación gratuita en el servidor con **PDFKit 0.21.0**, sin servicios externos ni instalación de Python para ejecutar la aplicación. Swagger 1.6.0 y Postman documentan **42 operaciones** en total.

## Descargar desde la web

**Cotización:** abrir Armador de PC, elegir DDR4/DDR5 y las piezas, ir a Revisar mi PC y comprobar la selección. En el resultado aparece **Descargar cotización PDF**. Se conserva Imprimir como alternativa. La descarga vuelve a consultar precios y disponibilidad: puede diferir de una comprobación anterior si cambió el catálogo. Requiere como mínimo CPU, motherboard y RAM; los faltantes y conflictos del resto se informan en el documento, sin presentar una combinación incompleta como compatible.

**Comprobante:** entrar a una cuenta en la demo (`http://localhost:3012/catalogo/#pedidos`) y abrir Mis pedidos. Un pedido confirmado muestra **Descargar comprobante PDF**. El backend también exige un pago aprobado y verificado. No se emite para una reserva pendiente, cancelada, vencida o en revisión. Solo puede descargarlo su propietario, incluso si otra cuenta tiene rol administrador.

Las descargas usan el gestor de archivos del navegador. Los botones indican la preparación y permiten reintentar ante un error. En celular el botón del comprobante ocupa una fila completa.

## Qué contiene cada documento

| Característica | Cotización | Comprobante demo |
| --- | --- | --- |
| Datos | Selección validada y catálogo actual | Copia histórica de las líneas del pedido |
| Importes | Se calculan de nuevo en el backend | Se comprueban contra subtotales y total guardados |
| Identificación | Referencia COT, fecha argentina, DDR y stock | Referencia DEMO, número y fecha del pedido, pago confirmado |
| Cooler incluido | Línea propia a $0, sin sumarlo dos veces | Solo los productos cobrables guardados en el pedido |
| Observaciones | Conflictos, pendientes, advertencias y presupuesto opcional | Compra educativa, sin cobros reales ni carácter fiscal |
| Efectos | No reserva ni modifica inventario | No genera pagos ni movimientos adicionales |

La plantilla A4 utiliza el isotipo de GEB, azul/turquesa, Manrope incrustada, tabla con importes alineados, total destacado, encabezado en cada página y numeración. Las filas se mantienen enteras y los encabezados de tabla se repiten al continuar. Los importes se formatean desde centavos `BigInt`, sin convertir los totales a punto flotante.

Ejemplos revisados: [cotización de dos páginas](../output/pdf/GEB-Cotizacion-Ejemplo.pdf) y [comprobante de la compra sandbox](../output/pdf/GEB-Comprobante-Demo.pdf). El manual técnico anterior es un documento independiente; esta etapa no lo reemplaza.

## API y Postman

| Método y ruta | Acceso | Resultado |
| --- | --- | --- |
| `POST /api/configuraciones/pdf` | Público | Cotización desde el mismo cuerpo que `/api/configuraciones/validar` |
| `GET /api/pedidos/:id/pdf` | Bearer y propietario; solo demo PostgreSQL | Comprobante de pedido confirmado con pago aprobado/verificado |

Ambas devuelven `application/pdf`, `Content-Disposition: attachment`, `Cache-Control: no-store` y `X-Content-Type-Options: nosniff`. Los errores mantienen el formato JSON de la API. No admiten parámetros de consulta. El navegador envía Bearer en la cabecera del comprobante y descarga un blob; no coloca JWT en enlaces ni en el PDF.

En Postman, carpeta **PDF**, completar los IDs reales del catálogo en `procesador_id`, `motherboard_id` y `memoria_id`. El ejemplo usa DDR4 y cooler incluido: ajustar la selección si la ficha elegida requiere otro tipo de refrigeración. Enviar y usar **Save response / Save to a file** para conservar el binario. Para el comprobante, usar `base_url` de la demo, un `token` vigente del propietario y `pedido_id` confirmado. La colección sigue siendo manual, sin scripts de tests.

Respuestas relevantes: **400** campos/query inválidos; **401** sesión ausente o revocada; **404** pedido ajeno/inexistente o componente no encontrado; **409** estado del pedido o importes incoherentes; **413** documento demasiado grande; **429** cuota agotada; **503** comprobante fuera de la demo. Los estados de compatibilidad incompleta o incompatible son documentos válidos con advertencias, no errores de formato de solicitud.

## Cómo se conecta el código

```mermaid
flowchart LR
    Web[Armador / Mis pedidos / Postman] --> R[Rutas y límites]
    R --> C[pdfController]
    C --> S[pdfService]
    S --> A[configuracionesService]
    S --> P[pedidosService: propiedad y estado]
    A --> DB[(Catálogo y fichas)]
    P --> H[(Pedido y pago históricos)]
    S --> T[src/pdf/documento.js]
    T --> B[PDF en memoria]
    B --> C
    C --> Web
```

| Archivo | Responsabilidad |
| --- | --- |
| `src/services/pdfService.js` | Prepara cotización/comprobante, comprueba estado e importes y define nombre seguro del archivo |
| `src/pdf/documento.js` | Dibuja marca, tablas, totales, observaciones, saltos y pies; formatea texto, fechas e importes |
| `src/pdf/assets/` | Fuentes locales y su licencia OFL; procedencia en su README |
| `src/controllers/pdfController.js` | Respuesta binaria y cabeceras de descarga; rechazo de query en cotización |
| `src/middlewares/pdfLimiter.js` | Cuota compartida de 10 solicitudes por minuto/IP entre ambas rutas |
| `src/routes/routesConfiguraciones.js`, `routesPedidos.js` | Montaje público o autenticado; pedidos reutiliza su rechazo de query |
| `public/catalogo/api.js` | Solicitud de PDF con timeout, Bearer cuando corresponde y errores comprensibles |
| `public/catalogo/pdf.js` | Descarga temporal del blob y liberación de su URL |
| `public/catalogo/armador.js`, `pedidos.js` | Botones, estado de preparación y descarte de respuestas si cambia selección/sesión |

No requiere migraciones ni tablas PDF. Se genera en memoria y se envía únicamente al solicitante; el servidor no crea un archivo público por cada descarga.

## Controles y comprobaciones realizadas

- Los precios, nombres, SKU, estado y propietario proceden de servicios/repositorios del backend. Se rechazan precios, URL e identificadores de usuario extra en la selección.
- La plantilla solo admite texto estructurado y recursos locales. No interpreta HTML ni descarga imágenes o fuentes proporcionadas por el cliente. Limpia controles de texto y direccionalidad; no incorpora nombres de archivo enviados por el usuario.
- Límite compartido de **10/minuto/IP**, **12 páginas** y **3 MiB** por resultado. La respuesta se completa antes de enviar cabeceras; al superar el tamaño se devuelve 413. Los límites en memoria corresponden a una instancia local.
- Comprobación HTTP temporal en la base demo: PDF válido, cabeceras, sesión ausente (401), otro propietario (404), pedido pendiente (409), campos/query no permitidos (400), cuota (429) y stock idéntico antes/después.
- Comprobante sintético con precio histórico $12,34 y dos unidades: subtotal/total $24,68, independiente del precio actual del producto. Las cuentas y pedidos de esa revisión se eliminaron al finalizar; no se simuló una aprobación del proveedor para una compra existente.
- Render de todos los ejemplos y de **11 páginas** con 30 nombres extensos e importes grandes: texto sin recortes, tablas repetidas, total exacto y numeración. Revisión de tildes, cooler incluido a $0, configuración incompleta, refrigeración pendiente e incompatibilidad DDR.
- Descarga real de ambos tipos desde el navegador integrado; armador y pedidos sin desborde horizontal en **320 y 375 px**. Se conservan autenticación y datos de otras cuentas.
- PDFKit MIT y Manrope OFL 1.1 con licencia incluida. `npm install` informó cero vulnerabilidades en el árbol instalado al incorporar la dependencia.

Se retiraron los scripts y documentos temporales de revisión. No se agregó una suite permanente. Esta etapa aplica controles concretos al PDF; la revisión OWASP integral y los escenarios externos de pago pendientes siguen registrados en el plan.
