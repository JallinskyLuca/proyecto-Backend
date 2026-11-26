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
    }
    movimientos_stock {
        bigint id PK
        bigint producto_id FK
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
    schema_migrations {
        text nombre PK
        text checksum
        timestamptz aplicada_en
    }
```

Hay seis tablas de negocio y una de control de migraciones. `schema_migrations` no tiene relaciones de negocio. El diagrama resume columnas; las restricciones completas están en `database/migrations/`.

- Una categoría tiene cero o más productos; cada producto pertenece a una categoría. Renombrar la categoría no cambia las relaciones.
- Un producto puede tener una ficha. Un `CHECK` exige campos coherentes según el tipo de componente. RAM expresa capacidad y módulos del kit completo.
- Un movimiento siempre pertenece a un producto y conserva su historial. El actor es nullable para poder conservar auditoría si una cuenta se elimina desde tareas administrativas; no hay endpoint de eliminación de cuentas.
- Una sesión pertenece a una cuenta. Se almacena el hash del identificador de sesión, no el JWT completo. El middleware consulta rol y sesión actuales.

## Responsabilidades

1. **Rutas y middlewares:** método HTTP, autenticación, permisos y límite de intentos.
2. **Controladores:** adaptan la solicitud y construyen respuestas JSON.
3. **Servicios y validadores:** aplican casos de uso, restricciones y reglas de compatibilidad. No reciben `req` ni `res`.
4. **Repositorios:** implementan persistencia SQL o JSON mediante la misma interfaz. El selector depende de `STORAGE_DRIVER` al arrancar.

Repository es el patrón central. El alcance actual no necesita microservicios ni otro framework para justificar estas responsabilidades.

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
| Migraciones con checksum y bloqueo | No aplicar dos veces una migración ni alterar silenciosamente una ya aplicada |
| Recursos del frontend y Swagger locales | La demo no depende de CDNs ni servicios externos del navegador |

Los precios del CRUD se devuelven como números JSON por compatibilidad con el contrato previo. La cotización del armador usa cadenas decimales exactas. Un eventual módulo de pedidos debería adoptar un contrato monetario uniforme.

## Límites actuales

El adaptador JSON es apropiado para aprendizaje y pruebas con un proceso local; no ofrece las garantías de concurrencia de PostgreSQL. El límite de login se guarda en memoria de un proceso. La API no está preparada aquí para múltiples instancias ni configurada para publicación en Internet.

El armador no verifica BIOS, QVL, fuente, refrigeración ni gabinete. `compatible` y `disponible` responden preguntas diferentes: una combinación puede ser compatible y no tener stock. Ninguna cotización reserva unidades.

## Referencias

- [Migraciones SQL](../database/migrations/).
- [Contrato OpenAPI](../public/api-docs/openapi.json).
- [Historial y contratos detallados](historial-desarrollo.md).
