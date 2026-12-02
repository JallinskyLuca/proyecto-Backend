// El reloj SQL libera disponibilidad aunque el proceso de vencimientos esté detenido.
export const reservadoSql = (alias = "p") =>
  `COALESCE((SELECT sum(rs.cantidad) FROM reservas_stock rs WHERE rs.producto_id=${alias}.id AND rs.estado='activa' AND rs.vence_en>statement_timestamp()),0)::integer`;
export const disponibleSql = (alias = "p") =>
  `GREATEST(0,${alias}.stock-(${reservadoSql(alias)}))::integer`;
