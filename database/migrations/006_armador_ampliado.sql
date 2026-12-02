ALTER TABLE componentes_pc ADD COLUMN datos JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(datos)='object');
ALTER TABLE componentes_pc DROP CONSTRAINT componentes_pc_tipo_check;
ALTER TABLE componentes_pc ADD CONSTRAINT componentes_pc_tipo_check CHECK (tipo IN ('procesador','motherboard','memoria','grafica','gabinete','fuente','refrigeracion','almacenamiento'));
ALTER TABLE componentes_pc DROP CONSTRAINT componentes_pc_ficha_coherente;
ALTER TABLE componentes_pc ADD CONSTRAINT componentes_pc_ficha_coherente CHECK (
 (tipo='procesador' AND socket IS NOT NULL AND tipo_memoria IS NULL AND formato_memoria IS NULL AND capacidad_gb IS NULL AND modulos IS NULL AND ranuras_memoria IS NULL AND memoria_max_gb IS NULL)
 OR (tipo='motherboard' AND socket IS NOT NULL AND tipo_memoria IS NOT NULL AND formato_memoria IS NOT NULL AND ranuras_memoria IS NOT NULL AND memoria_max_gb IS NOT NULL AND capacidad_gb IS NULL AND modulos IS NULL)
 OR (tipo='memoria' AND socket IS NULL AND tipo_memoria IS NOT NULL AND formato_memoria IS NOT NULL AND capacidad_gb IS NOT NULL AND modulos IS NOT NULL AND capacidad_gb>=modulos AND capacidad_gb%modulos=0 AND ranuras_memoria IS NULL AND memoria_max_gb IS NULL)
 OR (tipo IN ('grafica','gabinete','fuente','refrigeracion','almacenamiento') AND socket IS NULL AND tipo_memoria IS NULL AND formato_memoria IS NULL AND capacidad_gb IS NULL AND modulos IS NULL AND ranuras_memoria IS NULL AND memoria_max_gb IS NULL)
);
CREATE TABLE configuraciones_guardadas (
 id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY CHECK (id<=9007199254740991),
 usuario_id BIGINT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
 nombre TEXT NOT NULL CHECK (char_length(btrim(nombre)) BETWEEN 1 AND 80),
 seleccion JSONB NOT NULL CHECK (jsonb_typeof(seleccion)='object'),
 cotizacion JSONB NOT NULL CHECK (jsonb_typeof(cotizacion)='object'),
 creado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
 actualizado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX configuraciones_usuario ON configuraciones_guardadas(usuario_id,id DESC);
