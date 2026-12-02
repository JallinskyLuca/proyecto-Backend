# Arquitectura de GEB Hardware

La aplicación es un monolito de Node.js y Express. Mantener una sola aplicación permite estudiar HTTP, SQL, autorización y transacciones sin sumar despliegues. El frontend y la API comparten origen. PostgreSQL es el almacenamiento principal; el adaptador JSON permite practicar y probar sin servidor SQL.

## Relaciones de PostgreSQL

```mermaid
erDiagram
    categorias ||--o{ productos : clasifica
    productos ||--o| componentes_pc : tiene_ficha
    productos ||--o{ movimientos_stock : registra
    usuarios o|--o{ movimientos_stock : realiza
    usuarios ||--o{ sesiones : inicia
    usuarios ||--o{ configuraciones_guardadas : guarda
    usuarios ||--o| carritos : conserva
    carritos ||--o{ carrito_items : contiene
    productos ||--o{ carrito_items : selecciona
    usuarios ||--o{ pedidos : confirma
    pedidos ||--|{ pedido_items : conserva
    productos ||--o{ pedido_items : identifica
    pedido_items ||--o| reservas_stock : reserva
    pedidos ||--o| checkouts : inicia
    pedidos ||--o{ pagos : concilia
    pedidos o|--o{ movimientos_stock : descuenta_demo

    categorias {
        bigint id PK
        text nombre
        text clave UK "generada y normalizada"
        timestamptz creado_en
    }
    productos {
        bigint id PK
        bigint categoria_id FK
        text nombre
        numeric precio
        text descripcion
        text marca
        text sku UK
        text imagen
        boolean activo
        integer stock
        timestamptz creado_en
        timestamptz actualizado_en
    }
    componentes_pc {
        bigint producto_id PK,FK
        text tipo
        text socket
        text tipo_memoria
        text formato_memoria
        integer capacidad_gb
        integer modulos
        integer ranuras_memoria
        integer memoria_max_gb
        boolean demostracion
        jsonb datos
    }
    movimientos_stock {
        bigint id PK
        bigint producto_id FK
        bigint pedido_id FK "nullable; único junto a producto cuando existe"
        bigint usuario_id FK "nullable"
        text tipo
        integer cantidad
        text motivo
        integer stock_anterior
        integer stock_resultante
        timestamptz creado_en
    }
    usuarios {
        bigint id PK
        text email UK
        text password "hash bcrypt"
        text rol
    }
    sesiones {
        char id_hash PK "SHA256 del jti"
        bigint usuario_id FK
        timestamptz creado_en
        timestamptz vence_en
        timestamptz revocado_en "nullable"
    }
    configuraciones_guardadas {
        bigint id PK
        bigint usuario_id FK
        text nombre
        jsonb seleccion
        jsonb cotizacion
        timestamptz creado_en
        timestamptz actualizado_en
    }
    carritos {
        bigint id PK
        bigint usuario_id FK,UK
        bigint version
        timestamptz actualizado_en
    }
    carrito_items {
        bigint carrito_id PK,FK
        bigint producto_id PK,FK
        integer cantidad
    }
    pedidos {
        bigint id PK
        bigint usuario_id FK
        uuid clave_idempotencia "única por usuario"
        uuid referencia_pago UK
        char solicitud_hash
        text estado
        text entorno "demo"
        text moneda "ARS"
        numeric total
        timestamptz creado_en
        timestamptz vence_en
        timestamptz actualizado_en
    }
    pedido_items {
        bigint pedido_id PK,FK
        bigint producto_id PK,FK
        text sku
        text nombre
        integer cantidad
        numeric precio_unitario
        numeric subtotal
    }
    reservas_stock {
        bigint pedido_id PK,FK
        bigint producto_id PK,FK
        integer cantidad
        text estado
        timestamptz vence_en
    }
    checkouts {
        bigint pedido_id PK,FK
        text estado
        text orden_id UK
        text url
        timestamptz creado_en
        timestamptz actualizado_en
    }
    pagos {
        text proveedor_id PK
        bigint pedido_id FK
        text estado
        boolean verificado
        text observacion
        timestamptz actualizado_proveedor
        timestamptz consultado_en
    }
    webhook_eventos {
        bigint id PK
        char clave UK
        text recurso_id
        text estado
        integer intentos
        timestamptz proximo_intento
        uuid lease
        timestamptz tomado_en
    }
    catalogos_anteriores {
        bigint id PK
        timestamptz archivado_en
        text motivo
        text respaldo
        jsonb datos
    }
    schema_migrations {
        text nombre PK
        text checksum
        timestamptz aplicada_en
    }
```

Hay dieciséis tablas de negocio/archivo y una de control de migraciones. `catalogos_anteriores` conserva capturas del catálogo reemplazado; `schema_migrations` controla las migraciones. `webhook_eventos` no usa FK hacia pagos: la recepción se persiste antes de consultar el recurso del proveedor, que puede no corresponder a un pedido local. El diagrama resume columnas; las restricciones completas están en `database/migrations/`.

- Una categoría tiene cero o más productos; cada producto pertenece a una categoría. Renombrar la categoría no cambia las relaciones.
- Un producto puede tener una ficha. Un `CHECK` exige campos coherentes según el tipo de componente. RAM expresa capacidad y módulos del kit completo.
- Un movimiento siempre pertenece a un producto y conserva su historial. El actor es nullable para poder conservar auditoría si una cuenta se elimina desde tareas administrativas; no hay endpoint de eliminación de cuentas.
- Una sesión pertenece a una cuenta. Se almacena el hash del identificador de sesión, no el JWT completo. El middleware consulta rol y sesión actuales.
- Cada cuenta tiene como máximo un carrito. Sus líneas vinculan productos con cantidades; no son reservas. La clave compuesta evita duplicar un producto en el mismo carrito.
- Cada pedido pertenece a una cuenta y conserva las líneas con precios aceptados. Su reserva usa una FK compuesta hacia la misma línea pedido/producto. Cancelar o vencer no modifica inventario físico ni borra el historial del pedido.
- `checkouts` guarda un único intento de order por pedido; `pagos` permite detectar distintas aprobaciones para la misma referencia. Una confirmación válida vincula sus salidas al pedido y la combinación pedido/producto es única en movimientos. Las llamadas externas quedan fuera de transacciones SQL.

## Responsabilidades

1. **Rutas y middlewares:** método HTTP, autenticación, permisos y límite de intentos.
2. **Controladores:** adaptan la solicitud y construyen respuestas JSON o descargas PDF.
3. **Servicios y validadores:** aplican casos de uso, restricciones y reglas de compatibilidad. No reciben `req` ni `res`.
4. **Repositorios:** implementan persistencia SQL o JSON mediante la misma interfaz. El selector depende de `STORAGE_DRIVER` al arrancar.

El carrito privado utiliza PostgreSQL. Su cotización pública y la selección visitante funcionan también con el almacenamiento JSON; no hay persistencia privada del carrito en ese adaptador.

Repository es el patrón central. El alcance actual no necesita microservicios ni otro framework para justificar estas responsabilidades.

El [módulo PDF](pdf-profesional.md) reutiliza los servicios: `pdfService` consulta la cotización actual o el pedido propio con pago confirmado; `src/pdf/documento.js` dibuja el documento con logo y fuentes locales. `pdfController` devuelve el buffer como adjunto. No hay tablas ni migraciones nuevas para documentos, y su descarga no cambia inventario. Las dos rutas elevan el contrato a **42 operaciones**.

## Decisiones para explicar

| Decisión | Problema que resuelve |
| --- | --- |
| Consultas SQL parametrizadas | Los valores del cliente no se concatenan como SQL |
| FK, UNIQUE y CHECK | La base también protege relaciones, SKU, stock y fichas coherentes |
| `SELECT … FOR UPDATE` y transacción de stock | Dos salidas simultáneas no pueden consumir las mismas unidades |
| Baja lógica de productos | Ocultar un producto sin perder movimientos ni reutilizar su SKU |
| Sesiones persistidas junto a JWT | Logout y cambio de contraseña invalidan tokens antes de su vencimiento |
| Cotización con `BigInt` en centavos | Evitar sumas monetarias con punto flotante; devolver texto decimal exacto |
| Lectura agrupada del armador | Cotizar con precios, fichas y stock de una misma vista SQL |
| Versión y bloqueo del carrito | Una edición antigua devuelve 409; dos cambios simultáneos no se sobrescriben ni superan límites |
| Base demo y rol limitado | Probar con stock ficticio sin copiar usuarios ni usar el inventario principal |
| Clave idempotente y revisión de precios | Reintentar una confirmación sin duplicar pedidos y rechazar precios que cambiaron desde la revisión |
| Reservas con fecha SQL y bloqueo de productos | Dos pedidos no reservan la misma última unidad; vencimientos y cancelaciones liberan disponibilidad |
| Checkout único y recuperación por referencia | Una respuesta perdida no dispara otro POST de creación al proveedor |
| Webhook firmado y cola en PostgreSQL | Confirmar recepción durable, recuperar interrupciones y consultar el pago antes de cambiar inventario |
| Migraciones con checksum y bloqueo | No aplicar dos veces una migración ni alterar silenciosamente una ya aplicada |
| Recursos del frontend y Swagger locales | La demo no depende de CDNs ni servicios externos del navegador |
| PDF desde datos del backend y recursos locales | Cotizaciones actuales y comprobantes históricos sin HTML arbitrario ni tokens en enlaces |
| Host local, origen y JSON explícitos | Rechazar dominios ajenos, escrituras de otros sitios y cuerpos no previstos antes de procesar datos |
| Middleware común de seguridad y tiempos HTTP | Cabeceras, cuotas y trazabilidad coherentes en el backend y el gateway |

Los precios del CRUD se devuelven como números JSON por compatibilidad con el contrato previo. Las cotizaciones del armador, del carrito y los pedidos usan cadenas decimales exactas. Los pedidos conservan importes de la confirmación; el carrito usa los precios actuales.

## Límites actuales

El adaptador JSON es apropiado para aprendizaje y pruebas con un proceso local; no ofrece las garantías de concurrencia de PostgreSQL. El límite de login se guarda en memoria de un proceso. La API no está preparada aquí para múltiples instancias ni configurada para publicación en Internet.

El [armador ampliado](armador-ampliado.md) verifica fichas de gabinete, fuente, refrigeración y almacenamiento. `compatible` puede ser true, false o null si faltan datos; `disponible` informa stock por separado. No certifica BIOS, QVL, cables, potencia medida ni montaje final. Las PCs guardadas pertenecen a su cuenta y no reservan inventario.

El [carrito](carrito-demo.md) consulta precios actuales y no reserva ni descuenta stock. Los [pedidos demo](pedidos-reservas.md) reservan temporalmente; las salidas manuales respetan esas unidades. Un proceso recupera vencimientos al arrancar y cada 30 segundos. La [integración de pagos de prueba](pagos-mercadopago.md) verifica el recurso del proveedor antes de registrar una salida única; está deshabilitada por defecto y fue habilitada únicamente en la demo del propietario, con evidencia y escenarios externos pendientes documentados. Las notificaciones entran por un gateway mínimo separado; no se expone el catálogo ni la administración mediante el túnel. Los límites están en memoria y el JWT del navegador sigue accesible a JavaScript. Los controles incorporados no equivalen a una certificación OWASP.

## Referencias

- [Revisión OWASP: cambios, evidencia y pendientes](seguridad-owasp.md).

- [Migraciones SQL](../database/migrations/).
- [Contrato OpenAPI](../public/api-docs/openapi.json).
- [Historial y contratos detallados](historial-desarrollo.md).
