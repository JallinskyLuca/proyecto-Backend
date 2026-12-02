# Armador de PC: elección por pasos

Actualización del **27/11/2026**. Se tomó como referencia el recorrido del [armador de Compra Gamer](https://compragamer.com/armatupc?paso=1&tipo=26): elegir productos por etapa, consultar la selección y revisar el equipo al terminar. Se mantiene la identidad de **GEB Hardware**, sus colores, tipografía y logo. No se copió el código del sitio de referencia.

## Qué cambia para el usuario

El formulario largo se reemplaza por ocho etapas y una revisión final:

1. Procesador.
2. Motherboard.
3. Refrigeración.
4. Memoria RAM.
5. Placa de video.
6. Almacenamiento.
7. Fuente.
8. Gabinete.
9. Resumen y comprobación con el backend.

En escritorio, una columna muestra los componentes elegidos, el progreso y el total orientativo. Se puede editar cualquier paso desde esa columna. En pantallas pequeñas, se elige el paso desde un selector nativo. Un resumen desplegable permite editar las piezas en una lista vertical, sin filas que exijan deslizar hacia la derecha.

El uso móvil tiene prioridad: hasta 800 px se muestra una barra inferior fija con total, Anterior y Continuar (o Comprobar PC en el resumen). Se contemplan los márgenes seguros del dispositivo y espacio al final de la página para no tapar contenido. Los controles táctiles del armador miden al menos 44 px y los campos móviles usan letra de 16 px para evitar el zoom automático de iOS. Se reorganizan tarjetas y precios hasta anchos de 320 px. Búsqueda y orden usan filas separadas en móvil. La grilla usa `minmax(0, 1fr)` y sus hijos pueden reducirse, corrigiendo el ancho mínimo del panel que antes ensanchaba toda la página. La navegación del sitio permanece disponible en el armador móvil.

Los productos se cargan en la vista de a 12, con Ver más productos; las imágenes se solicitan al acercarse a la pantalla. El producto elegido permanece visible aunque quede fuera de los primeros 12 según el orden actual.

Cada producto tiene imagen, nombre, ficha breve, precio, stock y un botón de selección. Se puede buscar por nombre o SKU, ordenar por precio o nombre y ocultar diferencias conocidas. Un producto elegido se conserva visible aunque tenga diferencias con otra pieza. El filtro es orientativo: no certifica compatibilidad.

Los botones Anterior y Continuar guían el recorrido. CPU, motherboard y RAM son necesarios para solicitar la comprobación. Los demás componentes pueden quedar pendientes. El usuario puede abrir el resumen y volver a corregir cualquier pieza.

## Elegir DDR4 o DDR5

El armador empieza con dos opciones de plataforma. Motherboards y RAM se filtran siempre por el valor técnico `tipoMemoria`, incluso si se desactiva el filtro opcional de diferencias conocidas (activado inicialmente). No se busca la generación en el nombre del producto.

Los procesadores se acotan a los sockets de las motherboards disponibles para esa generación. Esto no demuestra soporte exacto de CPU/BIOS ni permite inferir que todos los procesadores de un socket acepten cualquier placa: se conservan los límites de verificación de las fichas. GPU, fuente, almacenamiento, gabinete y refrigeración mantienen sus opciones porque no tienen una generación de RAM de sistema propia; sus reglas de compatibilidad siguen aplicándose.

Cambiar de generación quita solamente CPU, motherboard o RAM que ya no corresponden a la nueva plataforma y lo informa. Las piezas restantes se conservan. Un cooler incluido queda pendiente si se quitó su CPU. La cotización anterior se invalida.

La selección admite el campo opcional `plataformaMemoria: "DDR4" | "DDR5"`. El frontend lo envía y la API contrasta tanto motherboard como RAM. Una selección contradictoria devuelve estado `incompatible` con el código `PLATAFORMA_MEMORIA_INCOMPATIBLE`; un valor fuera del enum devuelve 400. El campo es opcional para mantener las solicitudes anteriores. No cambia la cantidad de endpoints.

Mis PCs conserva el campo dentro del JSON de selección, sin migración adicional. Al recuperar un armado anterior sin ese campo, la interfaz toma la generación de la ficha de la motherboard o, en su ausencia, de la RAM. Los accesos rápidos respetan la plataforma elegida.

## Funciones conservadas

- **Cooler incluido:** aparece una tarjeta propia, sin costo adicional, solamente si la ficha del CPU confirma `incluyeCooler: true`. Se distingue de un cooler separado y no se agrega un segundo producto al presupuesto. Cambiar el CPU puede dejar la refrigeración pendiente si ya no corresponde usar el incluido.
- **Refrigeración separada:** permite elegir aire o líquida. Al seleccionar una líquida aparece la ubicación del radiador.
- **Cantidades:** RAM por unidad/kit y discos del mismo modelo, de 1 a 8. Un kit no se cuenta nuevamente por sus módulos internos.
- **Presupuesto:** se completa en la revisión final. El backend calcula el excedente o saldo.
- **Sin stock:** se informa en cada tarjeta y se permite agregar la pieza para explorar configuraciones. El proyecto no procesa compras ni reserva inventario.
- **Mis PCs:** guardar, cargar, actualizar, duplicar, comparar y eliminar configuraciones propias continúa usando las mismas rutas autenticadas.
- **Imprimir / Guardar PDF:** conserva la cotización del backend y oculta navegación, formularios y cuentas en la impresión.
- **Reiniciar:** borra la selección actual, con confirmación; conserva las configuraciones guardadas.

Los accesos rápidos de uso diario, gráfica con aire y gráfica con líquida se agrupan en un desplegable. Usan los ejemplos GEB si están disponibles. Si el catálogo fue reemplazado, buscan productos actuales por precio con una base de socket y RAM coincidentes; el de uso diario exige CPU con gráficos integrados y cooler incluidos confirmados. No constituyen recomendaciones de rendimiento ni garantizan que la PC esté completa: siempre se muestran los conflictos y datos pendientes de la comprobación del servidor. Si faltan fichas para preparar la base, se informa y se permite continuar manualmente.

## Archivos y conexión con el backend

| Archivo                               | Responsabilidad                                                                                            |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `public/catalogo/index.html`          | Contenedor del armador, estado del formulario, resultados, ejemplos y Mis PCs.                             |
| `public/catalogo/plataformaPc.js`     | Filtro compartido del frontend por generación de memoria y socket disponible.                              |
| `public/catalogo/armadorVista.js`     | Recorrido visual, tarjetas, búsqueda, orden, selección, resumen lateral y navegación.                      |
| `public/catalogo/armador.css`         | Estilos del armador, tarjetas, cotización, configuraciones guardadas, adaptación móvil e impresión.        |
| `public/catalogo/armador.js`          | Carga de opciones, selección normalizada, validación de la API y operaciones de configuraciones guardadas. |
| `public/catalogo/styles.css`          | Estilos generales del catálogo, acceso y administración. Se retiraron los estilos del formulario anterior. |
| `public/catalogo/ui.js` y `fichas.js` | Imágenes permitidas, escape de texto y resumen de fichas compartidos con el catálogo.                      |

Las tarjetas actualizan los controles del formulario `builder-form`, que se mantiene oculto como estado compartido. Su evento `change` invalida una cotización anterior, actualiza las reglas orientativas y vuelve a dibujar la selección. Los controles ocultos no representan otra pantalla ni una segunda fuente de datos.

`GET /api/configuraciones/opciones` sigue siendo la fuente de productos y fichas. El total lateral se suma en centavos con `BigInt`, contemplando cantidades y cooler incluido a cero. No se envía ese total al servidor.

En la revisión, `POST /api/configuraciones/validar` recibe IDs, cantidades y opciones. El backend consulta los precios actuales, aplica las reglas y devuelve total, errores, pendientes y disponibilidad. Ese resultado es la cotización que se puede imprimir y guardar. Editar componentes o presupuesto la invalida hasta comprobar nuevamente.

No se agregaron endpoints, migraciones, frameworks ni dependencias de ejecución. El cambio se ejecuta con las herramientas gratuitas del proyecto.

## Verificación realizada

Se verificaron la sintaxis de los módulos y las respuestas HTTP locales. Una comprobación temporal del DOM con consultas públicas reales a la API cubrió inicialización, IDs únicos, pasos requeridos, búsqueda sin resultados, selección de cooler incluido, cantidades, coincidencia de total con el servidor, presupuesto, refrigeración líquida y posición, foco, orden y reinicio. También se revisaron los estados de carga y error, el filtro, la selección manual y el recorrido de PCs guardadas con respuestas simuladas, sin escribir configuraciones en la base real. No se incorporó una suite de tests ni dependencias permanentes.

La primera entrega no había completado su revisión visual. Tras el reporte de desborde del propietario, se verificó el ancho con un navegador real de prueba sin ventanas: al inicio, el documento coincidió con el viewport a **320, 360, 375, 390, 412, 540, 768, 800, 1024 y 1440 px**. También se comprobó la selección desplegada y los productos a 320, 375, 412 y 768 px. No hubo desplazamiento horizontal de la página ni errores JavaScript.

Se verificaron además DDR4/DDR5 independientes del filtro opcional, selección manual, invalidación al cambiar de generación, respuesta real de validación y total, rechazo de valores fuera del enum, contradicciones entre plataforma y fichas, compatibilidad con solicitudes anteriores y recuperación/actualización de PCs guardadas con respuestas privadas simuladas. No se escribieron configuraciones de prueba en la base real. La comprobación y sus dependencias fueron temporales.

La [captura móvil actual de 375 px](previews/armador-mobile-ddr5.png) muestra el resultado. Las otras capturas anteriores son históricas.
