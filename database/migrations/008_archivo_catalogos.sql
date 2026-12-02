-- El reemplazo del catálogo conserva íntegro el inventario histórico en la misma base.
CREATE TABLE catalogos_anteriores (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    archivado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
    motivo TEXT NOT NULL,
    respaldo TEXT NOT NULL,
    datos JSONB NOT NULL CHECK (jsonb_typeof(datos)='object'),
    CHECK (jsonb_typeof(datos->'productos')='array'),
    CHECK (jsonb_typeof(datos->'categorias')='array'),
    CHECK (jsonb_typeof(datos->'componentes_pc')='array'),
    CHECK (jsonb_typeof(datos->'movimientos_stock')='array')
);
