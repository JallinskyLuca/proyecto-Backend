# Etapa 14 — Preparación para la presentación

Fecha: **26/11/2026**.

## Cambios

- README reducido a una portada con alcance, instalación, accesos, arquitectura, pruebas y próximos pasos. El README anterior se conservó en [historial-desarrollo.md](historial-desarrollo.md), incluidas las etapas 1–13 y los apuntes del curso. Se ajustaron sus enlaces de capturas a la nueva ubicación.
- [Diagrama de tablas](arquitectura.md) con las seis tablas de negocio, la tabla de migraciones y las decisiones que se pueden defender en la exposición.
- [Guion de presentación](presentacion.md) con demostraciones de permisos, inventario y reglas del armador.
- **OpenAPI 3.0.3** en `public/api-docs/openapi.json`: todas las operaciones de negocio y el diagnóstico HTTP, solicitudes, respuestas, errores, paginación y Bearer JWT. Se documentan los permisos admin, la baja lógica y la diferencia entre compatibilidad y disponibilidad.
- **Swagger UI local** en `/api/docs/` y descarga del contrato en `/api/openapi.json`. Sin CDN ni validador remoto; no persiste autorización. Solo se sirven los dos assets necesarios de la dependencia. La CSP particular de Swagger admite sus estilos; la del catálogo se conserva.
- Pruebas que validan el formato OpenAPI, comparan sus operaciones con las rutas de Express y comprueban la publicación de Swagger y el aislamiento de archivos privados.
- **GitHub Actions** en `.github/workflows/ci.yml`: push, pull request y ejecución manual; Node 24, PostgreSQL 19 temporal, `npm ci`, `npm test` y `npm run test:postgres`. Acciones fijadas por SHA, token de lectura y credenciales ficticias. No requiere secretos de esta instalación, publicación ni un servicio contratado.
- Comando **`npm run test:instalacion`**: verifica una copia nueva con dependencias propias, `.env` generado y una base `backend_release_...`. La contraseña SQL se hereda por el entorno del proceso; no se copia el `.env` original. Solo se copian carpetas compartibles. Limpia la copia y la base al terminar.
- Se deshabilitaron las estadísticas de instalación de Scarf mediante `scarfSettings.enabled=false`.

## Resultados locales

Entorno verificado: Windows, Node **24.16.0**, npm **11.13.0**, PostgreSQL **19**.

| Verificación | Resultado |
| --- | --- |
| `npm test` | **62/62** correctas |
| `npm run test:postgres` | **32/32** correctas en una base temporal |
| `npm run test:backup` | **1/1** correcta; respaldo y restauración con datos ficticios |
| `npm run test:instalacion` | Correcta: instalación de lockfile, esquema, semillas repetibles, 62 pruebas generales, arranque y recorrido HTTP |
| Recorrido de instalación | 28 productos, seis fichas, stock cero; cotización AM4/DDR4 compatible sin disponibilidad; registro, rechazo 403, promoción local, creación de producto y entrada de stock |
| Swagger en navegador | `GET /api/productos` desde Try it out: **200**, total **28** y paginación |
| Escritorio y móvil | Swagger renderizado sin errores de consola; viewport móvil de 390 px sin desborde horizontal después del ajuste del selector de servidor |
| YAML del workflow | Parseo correcto; configuración revisada con los ejemplos oficiales de servicios PostgreSQL |
| Datos compartibles | Usuarios de ejemplo vacíos; sin coincidencias de JWT_SECRET ni PGPASSWORD privados en los archivos candidatos a Git |

La copia nueva tiene sus propios `node_modules` y no copia cuentas reales, respaldos ni almacenamiento privado. El recorrido actúa solamente sobre su base generada. Los datos y cuentas de la base de desarrollo se consultaron por conteos al terminar; no se ejecutaron escrituras de negocio en esa base durante esta etapa.

Conteos finales en la base de desarrollo: **28 productos, dos usuarios, seis fichas, cinco migraciones, stock total cero y cero movimientos**. No quedaron bases temporales de estas verificaciones.

## Consolidación en Git

Se preparó la rama local `codex/preparar-presentacion` para reunir el trabajo de las etapas anteriores y esta entrega. `.env`, `.backups/`, `.local-data/`, dependencias y environments privados de Postman quedan fuera del commit. No se suben cambios al remoto en esta etapa.

## Evidencias

![Swagger UI en escritorio](previews/geb-swagger.jpg)

[Captura móvil](previews/geb-swagger-mobile.jpg). La consulta del catálogo en navegador es de solo lectura, sin login ni tokens en las capturas.

## Límites de la validación

El workflow está preparado y los comandos que ejecuta pasaron localmente. **Todavía no hay una ejecución de esta versión verificada en GitHub Actions**: eso requiere subir los commits al repositorio y revisar su ejecución. El respaldo y la prueba de instalación no se ejecutan en este workflow. No se afirma que la prueba local en Windows sustituya una ejecución en Linux.

El repositorio incluye las colecciones de Postman existentes. En esta etapa no se repitieron sus runners: el contrato se verificó con las suites HTTP y una consulta pública desde Swagger.

La instalación fue verificada desde una copia limpia de los archivos compartibles del workspace. No se clonó el remoto, que aún no contiene estos cambios. El control contra las rutas de Express detecta diferencias de cobertura; la validación OpenAPI no reemplaza las pruebas funcionales ni garantiza por sí sola cada respuesta futura.

## Referencias oficiales

- [Instalación de Swagger UI](https://swagger.io/docs/open-source-tools/swagger-ui/usage/installation/) y [configuración](https://swagger.io/docs/open-source-tools/swagger-ui/usage/configuration/).
- [Swagger Parser](https://apidevtools.com/swagger-parser/).
- [Servicios PostgreSQL en GitHub Actions](https://docs.github.com/en/actions/tutorials/use-containerized-services/create-postgresql-service-containers).
- [Costos de GitHub Actions](https://docs.github.com/en/billing/concepts/product-billing/github-actions): runners estándar gratuitos para repositorios públicos. Esta configuración no utiliza runners grandes ni publica artefactos.
