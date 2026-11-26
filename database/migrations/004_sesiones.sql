CREATE TABLE sesiones (
    id_hash CHAR(64) PRIMARY KEY,
    usuario_id BIGINT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    creado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
    vence_en TIMESTAMPTZ NOT NULL,
    revocado_en TIMESTAMPTZ,
    CHECK (vence_en > creado_en)
);
CREATE INDEX sesiones_usuario ON sesiones(usuario_id);
CREATE INDEX sesiones_vencimiento ON sesiones(vence_en);
