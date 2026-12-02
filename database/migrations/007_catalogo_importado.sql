-- Conserva la procedencia de cada importación sin confundir stock externo con inventario propio.
ALTER TABLE productos ADD COLUMN origen JSONB CHECK (origen IS NULL OR jsonb_typeof(origen)='object');
ALTER TABLE productos DROP CONSTRAINT productos_nombre_check;
ALTER TABLE productos ADD CONSTRAINT productos_nombre_check
    CHECK (char_length(nombre) BETWEEN 1 AND 300 AND char_length(btrim(nombre)) > 0);
CREATE UNIQUE INDEX productos_origen_unico ON productos ((origen->>'tienda'), (origen->>'id')) WHERE origen IS NOT NULL;

-- Compra Gamer no publica RAM máxima: NULL significa pendiente, nunca una capacidad inventada.
ALTER TABLE componentes_pc DROP CONSTRAINT componentes_pc_ficha_coherente;
ALTER TABLE componentes_pc ADD CONSTRAINT componentes_pc_ficha_coherente CHECK (
 (tipo='procesador' AND socket IS NOT NULL AND tipo_memoria IS NULL AND formato_memoria IS NULL AND capacidad_gb IS NULL AND modulos IS NULL AND ranuras_memoria IS NULL AND memoria_max_gb IS NULL)
 OR (tipo='motherboard' AND socket IS NOT NULL AND tipo_memoria IS NOT NULL AND formato_memoria IS NOT NULL AND ranuras_memoria IS NOT NULL AND capacidad_gb IS NULL AND modulos IS NULL)
 OR (tipo='memoria' AND socket IS NULL AND tipo_memoria IS NOT NULL AND formato_memoria IS NOT NULL AND capacidad_gb IS NOT NULL AND modulos IS NOT NULL AND capacidad_gb>=modulos AND capacidad_gb%modulos=0 AND ranuras_memoria IS NULL AND memoria_max_gb IS NULL)
 OR (tipo IN ('grafica','gabinete','fuente','refrigeracion','almacenamiento') AND socket IS NULL AND tipo_memoria IS NULL AND formato_memoria IS NULL AND capacidad_gb IS NULL AND modulos IS NULL AND ranuras_memoria IS NULL AND memoria_max_gb IS NULL)
);
