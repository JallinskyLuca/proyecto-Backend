# Armador ampliado y Mis PCs

Etapa 16, **27/11/2026**. Continúa el armador de CPU/motherboard/RAM y mantiene la aplicación local, sin servicios pagos ni suite de tests añadida.

## Funciones disponibles

El formulario admite CPU, motherboard, RAM, gráfica opcional, almacenamiento, fuente, gabinete y refrigeración. Hay tres ejemplos ficticios: oficina con cooler incluido, gaming con cooler de aire y gaming con líquida superior. El filtro oculta diferencias conocidas de socket, RAM, formato o largo; es una ayuda de interfaz. El servidor siempre vuelve a validar la selección.

- **Cooler incluido:** requiere `incluyeCooler:true` en la ficha de la presentación concreta. Se agrega al resumen a costo cero y no se descuenta como otro producto. No se deduce por el nombre del procesador ni por BOX/TRAY. Los datos desconocidos quedan pendientes; no se convierten en `false`.
- **Cooler separado:** agrega su precio y stock una sola vez. Se comprueba socket, altura y altura de RAM cuando la ficha lo permite. En líquido, tamaño admitido, grosor total con ventiladores y posición del radiador; al frente se contrasta también el largo libre de gráfica declarado para ese montaje.
- **Gabinete:** formatos de motherboard, dimensiones de gráfica, ranuras de expansión, altura de cooler y dimensiones/formato de fuente.
- **Fuente:** potencia de sistema recomendada en fichas y conectores EPS/PCIe/GPU declarados. La estimación `CPU + GPU + 50 W` es una orientación visible, no una medición ni una certificación. No se asume que dos cables distintos sean intercambiables. Al cargar fichas no contar el mismo conector físico dos veces.
- **Almacenamiento:** unidades del mismo modelo, puertos SATA y bahías o ranuras NVMe y tamaño M.2. Esta versión admite SATA de 2,5/3,5 pulgadas y M.2 NVMe, no M.2 SATA.
- **Presupuesto:** límite opcional y diferencia contra el total calculado por el servidor en centavos.
- **Mis PCs:** guardar, recuperar, actualizar, duplicar y eliminar configuraciones propias; comparar dos con su referencia original y una consulta actual. Se pueden guardar borradores incompletos. El máximo es de 100 por cuenta. Las referencias no reservan stock ni constituyen pedidos.
- **Cotización PDF:** botón “Imprimir / Guardar PDF”; abre la impresión del navegador con una vista de la cotización, sin el formulario ni las cuentas. Elegir “Guardar como PDF”. No requiere una librería de generación de PDF en el backend.

## Resultado de validación

| Estado         | `compatible` | Significado                                                                  |
| -------------- | ------------ | ---------------------------------------------------------------------------- |
| `compatible`   | `true`       | Las fichas cumplen las reglas implementadas                                  |
| `incompatible` | `false`      | Hay conflictos conocidos, detallados en `errores`                            |
| `incompleta`   | `null`       | No hay conflictos conocidos, pero faltan componentes o datos en `pendientes` |

`disponible` informa stock de los productos elegidos; es independiente de la compatibilidad. `completo` indica selección de modo completo sin conflictos ni pendientes, no que esté disponible para comprar. Los precios del cliente se rechazan. Un componente inactivo/inexistente produce 404; una combinación incompatible pero bien formada devuelve 200.

El modo `basico` conserva la consulta anterior de CPU/motherboard/RAM. Para agregar otros componentes se usa `completo`; no se permite usar `basico` para eludir las comprobaciones de componentes adicionales.

## Endpoints actuales: 25 en total

Las dos operaciones anteriores se amplían. Se agregan cinco para cuentas autenticadas:

| Método | Ruta                            | Resultado                                                   |
| ------ | ------------------------------- | ----------------------------------------------------------- |
| GET    | `/api/configuraciones/opciones` | Ocho grupos de opciones activas con ficha                   |
| POST   | `/api/configuraciones/validar`  | Cotización actual y compatibilidad                          |
| GET    | `/api/configuraciones/mias`     | Hasta 100 registros propios, más recientes primero          |
| POST   | `/api/configuraciones/mias`     | Guarda nombre, selección validada y cotización del servidor |
| GET    | `/api/configuraciones/mias/:id` | Devuelve referencia histórica y consulta actual             |
| PUT    | `/api/configuraciones/mias/:id` | Actualiza nombre/selección y reemplaza su referencia        |
| DELETE | `/api/configuraciones/mias/:id` | Elimina solo una configuración propia                       |

Una cuenta ajena recibe 404 al consultar, modificar o eliminar el registro de otro usuario. El cuerpo de guardado no acepta `usuarioId` ni cotización del cliente. Si un producto deja de poder cotizarse, la recuperación conserva la referencia y devuelve `actual:null` con un aviso. La comparación recalcula al seleccionar cada registro; no es una actualización en tiempo real.

```json
{
  "nombre": "Mi PC de oficina",
  "seleccion": {
    "modo": "completo",
    "procesadorId": 1,
    "motherboardId": 2,
    "memoriaId": 3,
    "gabineteId": 4,
    "fuenteId": 5,
    "almacenamientoId": 6,
    "refrigeracion": "incluida",
    "cantidadMemorias": 1,
    "presupuesto": 800000
  }
}
```

Los IDs del ejemplo son ilustrativos: copiar los reales de `/opciones`. Usar en Postman las 25 solicitudes manuales, completar `configuracion_id` con la respuesta de guardado y autorizar con el token de esa cuenta. No hay scripts de tests.

## Archivos y relaciones de esta ampliación

| Archivo                                            | Responsabilidad y conexiones                                                                                                                                                    |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/validators/camposComponentes.js`              | Define campos y etiquetas de los ocho tipos. Lo usa el validador y se sirve públicamente como `/catalogo/campos-componentes.js` para el editor; no expone configuración privada |
| `src/validators/especificaciones.js`               | Valida perfiles, presentación/cooler, selección, cantidades y campos permitidos                                                                                                 |
| `src/services/compatibilidadPc.js`                 | Aplica reglas de dimensiones, energía, conexiones y almacenamiento; separa conflicto de dato pendiente                                                                          |
| `src/services/configuracionesService.js`           | Coordina las lecturas, las reglas, la cotización exacta, el presupuesto y la línea de cooler incluido                                                                           |
| `src/services/armadosService.js`                   | Valida el nombre, genera la referencia en servidor y recalcula al recuperar una PC                                                                                              |
| `src/repositories/armadosRepository.js`            | Implementa propiedad por usuario, listado, guardado, cuota y eliminación en PostgreSQL/JSON                                                                                     |
| `src/repositories/postgres/especificacionesSql.js` | Mantiene las columnas tipadas anteriores y guarda datos adicionales en JSONB; combina ambos al leer                                                                             |
| `src/controllers/configuracionesController.js`     | Adapta HTTP y la identidad comprobada a ambos servicios                                                                                                                         |
| `src/routes/routesConfiguraciones.js`              | Monta las siete operaciones; protege las cinco de Mis PCs con el middleware de sesión                                                                                           |
| `src/config/pool.js`                               | Verifica la columna y tabla nuevas al iniciar                                                                                                                                   |
| `src/app.js`                                       | Entrega el módulo público de campos además de las rutas previas                                                                                                                 |
| `database/migrations/006_armador_ampliado.sql`     | Amplía tipos, agrega `datos` JSONB y crea `configuraciones_guardadas` con FK a usuarios e índice por propietario                                                                |
| `database/seeds/armador.json`                      | Agrega 13 productos ficticios con datos completos, con y sin cooler, dos gabinetes/fuentes, aire/líquida y NVMe/SATA                                                            |
| `public/catalogo/armador.js`                       | Formulario, ejemplos, filtros orientativos, cotización, presupuesto, guardado, duplicación, comparación e impresión                                                             |
| `public/catalogo/fichas.js`                        | Construye el editor desde los metadatos; deja vacíos los datos desconocidos y muestra solo lo que corresponde al tipo                                                           |
| `public/catalogo/app.js`                           | Inicializa el editor y notifica cambios de sesión para limpiar registros privados de la vista                                                                                   |
| `public/catalogo/index.html` y `styles.css`        | Contienen controles accesibles, estados, Mis PCs y estilos de impresión                                                                                                         |
| `public/api-docs/openapi.json` y `postman/`        | Documentan perfiles, resultados y operaciones nuevas sin credenciales                                                                                                           |

`configuraciones_guardadas` tiene `id`, `usuario_id`, `nombre`, `seleccion`, `cotizacion`, `creado_en` y `actualizado_en`. La FK pertenece a la cuenta. Los productos se referencian dentro de la selección, se validan al guardar/recuperar y mantienen la baja lógica del catálogo. En JSON se usa `.local-data/configuraciones.json`, separado por `usuarioId`.

## Preparar esta versión

```powershell
npm run db:backup
npm run db:migrate
npm run db:seed:armador
npm start
```

Se creó un respaldo privado antes de aplicar 006. No se modifican las migraciones 001–005. En una instalación nueva se ejecuta también `db:seed` antes de `db:seed:armador`. Con las dos semillas completas hay **41 productos y 19 fichas**. Las cuentas y stock existentes se conservan. Las opciones de la nueva interfaz requieren recargar la página después de actualizar el servidor.

## Comprobación y límites

Se comprobaron los casos de incluido/separado/ausente/desconocido, incompatibilidades, almacenamiento, presupuesto, AIO, stock y acceso entre cuentas usando archivos JSON y una base PostgreSQL desechable. Se compararon los 28 productos y seis perfiles anteriores y las cuentas con la referencia previa: se conservaron. Estas comprobaciones son temporales, no una suite incorporada al repositorio. La revisión visual en Chrome se interrumpió con Escape; no se afirma una verificación visual completa de esta edición.

La lógica verifica las fichas cargadas. Quedan fuera una certificación térmica, soporte específico de BIOS/CPU, QVL, ajuste real del disipador, protocolos/versiones/cables exactos, restricciones compartidas de puertos y medición eléctrica. Los ejemplos son ficticios; no se infiere un cooler incluido para un producto real sin confirmar su presentación. AMD publica qué versiones incluyen solución térmica en su [referencia de refrigeración](https://www.amd.com/en/products/processors/ecosystem/cpu-cooler-solutions.html).

El PDF de 42 páginas conserva la explicación de la estructura base del 26/11. Este documento describe la ampliación del 27/11 y prevalece donde cambian fichas, endpoints o alcance.
