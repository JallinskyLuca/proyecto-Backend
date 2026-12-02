# Catálogo de Compra Gamer

El comando local `npm run catalogo:compragamer` captura la misma fuente JSON pública que usa la tienda. No requiere cuentas, claves ni automatizar miles de visitas. El catálogo de demostración sigue disponible como semilla histórica; no ejecutar `db:seed` ni `db:seed:armador` después del reemplazo si se quiere conservar exclusivamente Compra Gamer.

```powershell
npm run catalogo:compragamer -- descargar
# Revisar .local-data/compragamer/catalogo.json antes de reemplazar.
npm run catalogo:compragamer -- importar --reemplazar
```

`descargar` obtiene productos, características, marcas, categorías y datos del armador, y prepara un archivo validado sin escribir en PostgreSQL. `preparar` vuelve a generar ese archivo a partir de la última captura local. Los archivos se conservan en `.local-data/compragamer/`, excluidos de Git. La descarga contiene una foto del catálogo en el tiempo, no una sincronización automática.

`importar --reemplazar` exige PostgreSQL y una captura válida no vacía. Crea un respaldo completo `.dump` en `.backups/`, aplica las migraciones pendientes y archiva íntegramente productos, fichas, categorías y movimientos de inventario anteriores en la tabla `catalogos_anteriores`, dentro de la misma base. Después reemplaza el catálogo activo en esa misma transacción. Conserva cuentas y sesiones, y no reinicia las secuencias de IDs. Si hay PCs guardadas, cancela el reemplazo para preservar sus referencias. Ante un error SQL, el catálogo anterior se conserva por rollback. El reporte `ultima-importacion.json` registra conteos, ID de archivo histórico, respaldo y SHA-256 del archivo importado. `npm run catalogo:compragamer -- historial` lista los archivos históricos. Se preservan sus IDs, nombres, stocks, fechas y relaciones originales, sin vencimiento ni eliminación automática.

## Datos importados

- SKU local `CG-<ID de Compra Gamer>`: conserva la identidad de origen aunque el SKU del fabricante se repita o incluya caracteres incompatibles con el formato local. Los códigos originales quedan en `origen.codigos`.
- Precio especial en ARS, por transferencia o depósito. Precio de lista, URL, fecha de consulta, condición outlet, disponibilidad externa y fotos quedan en `origen`. El detalle de producto muestra la referencia y el medio de pago.
- Productos y combos con precio positivo; los no vendibles quedan inactivos. No se importan servicios internos ni las opciones gratuitas de usar un cooler incluido.
- Stock propio **cero**: el stock de otra tienda no es inventario de GEB. Los movimientos anteriores se retiran del inventario activo y se conservan íntegros en `catalogos_anteriores.datos.movimientos_stock`, junto a sus productos originales, además del respaldo.
- Nombre completo de hasta 300 caracteres. Descripción de hasta 2000 caracteres elaborada a partir de atributos públicos; atributos íntegros en el archivo de captura y en `productos.origen.caracteristicas`.
- Fotos remotas del dominio de imágenes de Compra Gamer, con ilustración local cuando no hay foto. Su disponibilidad depende de ese dominio. El renderizador admite únicamente HTTPS de ese host y escapa el contenido externo.

## Fichas del armador

Se traducen solamente los valores publicados y válidos para el modelo de datos de GEB. Las fichas importadas tienen `demostracion: false`; eso indica procedencia real, no una certificación de compatibilidad. Los sockets se normalizan a AM4, AM5, LGA1700, etc.; las generaciones de CPU/BIOS siguen requiriendo confirmación del fabricante.

Los datos que la fuente no publica quedan ausentes: RAM máxima de motherboard, largo de fuente, espacio máximo para fuente en gabinete y grosor de radiador. El armador los informa como pendientes cuando corresponde. No se supone un tamaño M.2 2280 solo por decir NVMe ni se presenta un combo como una CPU individual. Los componentes cuya ficha mínima está incompleta permanecen en el catálogo y se enumeran en `resumen.fichasPendientes`; no se ofrecen en el armador hasta completar su ficha.

Los ejemplos ficticios ligados a los SKU de las semillas se ocultan cuando esos productos no están en el catálogo cargado.

Las tarjetas con espesor fraccionario usan el entero superior de ranuras físicas. En fuentes, los PCIe 6+2 cuentan una sola vez como conectores de 8. Los soportes genéricos de radiador sin posición no se transforman en soporte frontal o superior.

## Recuperación

```powershell
npm run db:restore -- --file .backups/<respaldo-indicado-en-el-reporte>.dump
```

La restauración crea una base nueva de revisión y conserva la activa. Para volver a usar la restaurada, ajustar `PGDATABASE` en el `.env` privado y reiniciar el servidor. Las sesiones restauradas se revocan: hay que iniciar sesión nuevamente.
