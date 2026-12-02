ALTER TABLE pedidos DROP CONSTRAINT pedidos_estado_check;
ALTER TABLE pedidos ADD CONSTRAINT pedidos_estado_check CHECK (estado IN ('pendiente','confirmado','cancelado','vencido','en_revision'));
ALTER TABLE pedidos ADD COLUMN referencia_pago UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE;
ALTER TABLE reservas_stock DROP CONSTRAINT reservas_stock_estado_check;
ALTER TABLE reservas_stock ADD CONSTRAINT reservas_stock_estado_check CHECK (estado IN ('activa','liberada','vencida','consumida'));
ALTER TABLE movimientos_stock ADD COLUMN pedido_id BIGINT REFERENCES pedidos(id) ON DELETE RESTRICT;
ALTER TABLE movimientos_stock ADD CONSTRAINT movimiento_pedido_salida CHECK (pedido_id IS NULL OR tipo='salida');
CREATE UNIQUE INDEX movimientos_pedido_producto ON movimientos_stock(pedido_id,producto_id) WHERE pedido_id IS NOT NULL;

-- Una sola creación remota por pedido. Una respuesta desconocida se concilia; no se repite el POST.
CREATE TABLE checkouts (
    pedido_id BIGINT PRIMARY KEY REFERENCES pedidos(id) ON DELETE CASCADE,
    estado TEXT NOT NULL CHECK (estado IN ('creando','listo','desconocido','bloqueado')),
    preferencia_id TEXT UNIQUE,
    url TEXT,
    creado_en TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    actualizado_en TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    CHECK (estado<>'listo' OR (preferencia_id IS NOT NULL AND url IS NOT NULL))
);
CREATE TABLE pagos (
    proveedor_id TEXT PRIMARY KEY CHECK (proveedor_id ~ '^[0-9]{1,24}$'),
    pedido_id BIGINT NOT NULL REFERENCES pedidos(id) ON DELETE CASCADE,
    estado TEXT NOT NULL CHECK (char_length(estado) BETWEEN 1 AND 40),
    verificado BOOLEAN NOT NULL,
    observacion TEXT,
    actualizado_proveedor TIMESTAMPTZ NOT NULL,
    consultado_en TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX pagos_pedido ON pagos(pedido_id,consultado_en DESC);
CREATE TABLE webhook_eventos (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    clave CHAR(64) NOT NULL UNIQUE,
    pago_id TEXT NOT NULL CHECK (pago_id ~ '^[0-9]{1,24}$'),
    estado TEXT NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente','procesando','procesado','agotado')),
    intentos INTEGER NOT NULL DEFAULT 0 CHECK (intentos BETWEEN 0 AND 8),
    proximo_intento TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    lease UUID,
    tomado_en TIMESTAMPTZ,
    ultimo_error TEXT,
    creado_en TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX webhook_pendientes ON webhook_eventos(proximo_intento,id) WHERE estado IN ('pendiente','procesando');
