-- No se modifican las migraciones ya aplicadas. Los registros antiguos se conservan para auditoría.
ALTER TABLE checkouts RENAME COLUMN preferencia_id TO orden_id;
-- Un enlace de Preferences nunca se reutiliza con el contrato de Orders.
UPDATE checkouts SET estado='bloqueado',url=NULL,actualizado_en=clock_timestamp();
ALTER TABLE webhook_eventos RENAME COLUMN pago_id TO recurso_id;
ALTER TABLE webhook_eventos DROP CONSTRAINT webhook_eventos_pago_id_check;
ALTER TABLE webhook_eventos ADD CONSTRAINT webhook_recurso_id_check CHECK (recurso_id ~ '^(ORDTST[A-Z0-9]{20,40}|[0-9]{1,24})$');
UPDATE webhook_eventos SET estado='agotado',ultimo_error='FLUJO_PREFERENCES_RETIRADO' WHERE estado IN ('pendiente','procesando');
ALTER TABLE pagos DROP CONSTRAINT pagos_proveedor_id_check;
ALTER TABLE pagos ADD CONSTRAINT pagos_proveedor_id_check CHECK (proveedor_id ~ '^(ORDTST[A-Z0-9]{20,40}|[0-9]{1,24})$');
COMMENT ON COLUMN pagos.proveedor_id IS 'ID de order ORDTST; IDs numéricos previos se conservan como historial de Preferences.';
COMMENT ON COLUMN pagos.estado IS 'Estado normalizado de la order: approved, pending, in_process, authorized, rejected, cancelled, refunded o desconocido.';
