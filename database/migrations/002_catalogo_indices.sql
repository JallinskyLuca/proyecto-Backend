CREATE INDEX productos_precio_id ON productos (precio, id);
CREATE INDEX productos_categoria_normalizada ON productos (
    lower(translate(normalize(btrim(categoria), NFC), 'ÁÉÍÓÚÜÑáéíóúüñ', 'AEIOUUNaeiouun'))
);
