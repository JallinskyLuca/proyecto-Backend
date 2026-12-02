-- Pedidos educativos: todavía no hay pagos ni salidas de inventario asociadas.
CREATE TABLE pedidos (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    usuario_id BIGINT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    clave_idempotencia UUID NOT NULL,
    solicitud_hash CHAR(64) NOT NULL,
    estado TEXT NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente','cancelado','vencido')),
    entorno TEXT NOT NULL DEFAULT 'demo' CHECK (entorno='demo'),
    moneda TEXT NOT NULL DEFAULT 'ARS' CHECK (moneda='ARS'),
    total NUMERIC(24,2) NOT NULL CHECK (total>0),
    creado_en TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    vence_en TIMESTAMPTZ NOT NULL,
    actualizado_en TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    UNIQUE (usuario_id,clave_idempotencia),
    CHECK (vence_en>creado_en)
);
CREATE INDEX pedidos_usuario_pagina ON pedidos(usuario_id,id DESC);
CREATE INDEX pedidos_pendientes_vencimiento ON pedidos(vence_en,id) WHERE estado='pendiente';

CREATE TABLE pedido_items (
    pedido_id BIGINT NOT NULL REFERENCES pedidos(id) ON DELETE CASCADE,
    producto_id BIGINT NOT NULL REFERENCES productos(id) ON DELETE RESTRICT,
    sku TEXT NOT NULL,
    nombre TEXT NOT NULL,
    cantidad INTEGER NOT NULL CHECK (cantidad BETWEEN 1 AND 10),
    precio_unitario NUMERIC(24,2) NOT NULL CHECK (precio_unitario>0),
    subtotal NUMERIC(24,2) NOT NULL CHECK (subtotal=precio_unitario*cantidad),
    PRIMARY KEY (pedido_id,producto_id)
);
CREATE INDEX pedido_items_producto ON pedido_items(producto_id);

CREATE TABLE reservas_stock (
    pedido_id BIGINT NOT NULL,
    producto_id BIGINT NOT NULL,
    cantidad INTEGER NOT NULL CHECK (cantidad BETWEEN 1 AND 10),
    estado TEXT NOT NULL DEFAULT 'activa' CHECK (estado IN ('activa','liberada','vencida')),
    vence_en TIMESTAMPTZ NOT NULL,
    PRIMARY KEY (pedido_id,producto_id),
    FOREIGN KEY (pedido_id,producto_id) REFERENCES pedido_items(pedido_id,producto_id) ON DELETE CASCADE
);
CREATE INDEX reservas_stock_disponibles ON reservas_stock(producto_id,vence_en) INCLUDE(cantidad) WHERE estado='activa';
