CREATE TABLE componentes_pc (
    producto_id BIGINT PRIMARY KEY REFERENCES productos(id) ON DELETE RESTRICT,
    tipo TEXT NOT NULL CHECK (tipo IN ('procesador','motherboard','memoria')),
    socket TEXT CHECK (socket ~ '^[A-Z0-9][A-Z0-9-]{1,19}$'),
    tipo_memoria TEXT CHECK (tipo_memoria IN ('DDR4','DDR5')),
    formato_memoria TEXT CHECK (formato_memoria IN ('DIMM','SO-DIMM')),
    capacidad_gb INTEGER CHECK (capacidad_gb BETWEEN 1 AND 2048),
    modulos INTEGER CHECK (modulos BETWEEN 1 AND 8),
    ranuras_memoria INTEGER CHECK (ranuras_memoria BETWEEN 1 AND 8),
    memoria_max_gb INTEGER CHECK (memoria_max_gb BETWEEN 1 AND 2048),
    demostracion BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT componentes_pc_ficha_coherente CHECK (
        (tipo='procesador' AND socket IS NOT NULL AND tipo_memoria IS NULL AND formato_memoria IS NULL AND capacidad_gb IS NULL AND modulos IS NULL AND ranuras_memoria IS NULL AND memoria_max_gb IS NULL)
        OR (tipo='motherboard' AND socket IS NOT NULL AND tipo_memoria IS NOT NULL AND formato_memoria IS NOT NULL AND ranuras_memoria IS NOT NULL AND memoria_max_gb IS NOT NULL AND capacidad_gb IS NULL AND modulos IS NULL)
        OR (tipo='memoria' AND socket IS NULL AND tipo_memoria IS NOT NULL AND formato_memoria IS NOT NULL AND capacidad_gb IS NOT NULL AND modulos IS NOT NULL AND capacidad_gb >= modulos AND capacidad_gb % modulos = 0 AND ranuras_memoria IS NULL AND memoria_max_gb IS NULL)
    )
);
CREATE INDEX componentes_pc_tipo ON componentes_pc(tipo, producto_id);
