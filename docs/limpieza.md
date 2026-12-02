# Revisión y simplificación del proyecto

Fecha: **26/11/2026**. Alcance solicitado: conservar la aplicación y su documentación, retirar tests e infraestructura de verificación no trabajados en el curso, y explicar la estructura final en un PDF.

## Qué se retiró

- Los **18 archivos de `tests/`**, incluidos helpers y pruebas de integración.
- `.github/workflows/ci.yml`: el workflow de pruebas automáticas.
- `scripts/verificar-instalacion.js` y `scripts/probar-postgres-temporal.js`.
- Los comandos npm `test`, `test:postgres`, `test:postgres:isolated`, `test:backup` y `test:instalacion`.
- `@apidevtools/swagger-parser`, usado por los tests, y `@fontsource-variable/manrope`, usado para obtener una fuente que ya está copiada localmente con su licencia.
- Las colecciones anteriores orientadas a runners: se reemplazaron por una colección con **20 solicitudes manuales**, sin eventos, scripts ni aserciones.
- El reporte de QA `docs/validacion-entrega.md`, seis capturas antiguas y la copia de referencia `logo-geb-original.png`, sin uso en la interfaz.
- El import sin uso `ilustracion` del frontend y exports que solo se consumían dentro del mismo módulo. `errorDatos` se importa directamente desde su utilidad en el repositorio SQL de productos.

## Qué se conserva y por qué

Las validaciones de entrada, los permisos y las sesiones son parte del funcionamiento del backend. Las restricciones SQL y las transacciones protegen los datos. Las migraciones ya aplicadas se conservan porque las bases existentes registran sus checksums.

Los dos adaptadores de persistencia siguen conectados a `STORAGE_DRIVER`; no son archivos muertos. La importación JSON y las semillas tienen comandos propios y cumplen objetivos distintos. Swagger y Postman permiten usar la API manualmente. Los respaldos son una utilidad de operación, independiente de los tests retirados.

Se conservan la marca activa, la fuente y su licencia, las ilustraciones que permite seleccionar el editor y dos capturas enlazadas por la documentación. No se eliminan credenciales locales, cuentas, productos ni respaldos privados.

## Documentación final

- [Manual completo en texto](guia-proyecto.md).
- [Manual completo en PDF](../output/pdf/GEB-Hardware-Manual-del-Proyecto.pdf).
- [Arquitectura](arquitectura.md), [presentación](presentacion.md) e [historial resumido](historial-desarrollo.md).

## Comprobación posterior

- Sintaxis de todos los módulos JavaScript y árbol de las seis dependencias de ejecución correctos.
- Recorrido con un servidor y datos JSON temporales: catálogo de 28 ejemplos, registro/login, rechazo de escrituras de usuario común, rol por CLI, alta y baja reversible, entradas/salidas, rechazo de stock insuficiente, historial, compatibilidad/incompatibilidad y revocación al salir.
- Recursos del catálogo, fuente local, Swagger y OpenAPI disponibles. La colección de Postman contiene 20 solicitudes y ningún evento o script de tests.
- Vista previa reiniciada con el código final en `http://localhost:3010/`, conectada a PostgreSQL. Catálogo de 28 productos y cotización AM4/DDR4 de solo lectura correctos; Swagger responde 200. No se hicieron escrituras de negocio en la base real durante esta comprobación.
- Manual revisado mediante renderizado de sus páginas y control de texto/márgenes. No se conserva el servidor, los datos ni los scripts temporales de comprobación dentro del proyecto.
