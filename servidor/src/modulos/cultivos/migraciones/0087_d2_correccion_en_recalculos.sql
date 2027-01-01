-- D2: la corrección de peso de un lote también cambia el costo de lo producido que ya se aplicó a una siembra. Misma
-- función de la 0066 (los privilegios se conservan), con la clase nueva.
CREATE OR REPLACE FUNCTION cultivos.diferencia_por_registrar(movimiento uuid, documento_de_costo uuid)
RETURNS numeric
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  WITH empresa AS (SELECT nullif(current_setting('app.empresa_id', true), '')::uuid AS id)
  SELECT CASE WHEN documento_de_costo IS NULL THEN
      coalesce((SELECT -m.costo_total - r.costo
                  FROM cultivos.renglones_de_aplicacion r
                  JOIN inventarios.movimientos m ON m.id = r.movimiento_id AND m.empresa_id = r.empresa_id
                 WHERE r.movimiento_id = movimiento AND r.empresa_id = e.id AND m.vigente), 0)
    ELSE
      coalesce((SELECT sum(p.monto)
                  FROM inventarios.repartos_por_salida p
                  JOIN inventarios.documentos d ON d.id = p.documento_id AND d.empresa_id = p.empresa_id
                 WHERE p.documento_id = documento_de_costo AND p.movimiento_de_salida_id = movimiento
                   AND p.empresa_id = e.id AND d.estado = 'vigente'
                   AND d.clase IN ('costo_adicional', 'rebaja_de_costo', 'correccion_de_produccion')), 0)
      - coalesce((SELECT sum(x.diferencia)
                    FROM cultivos.recalculos_de_insumos x
                   WHERE x.movimiento_id = movimiento AND x.documento_de_costo_id = documento_de_costo
                     AND x.restituye_a_id IS NULL AND x.empresa_id = e.id), 0)
    END
    FROM empresa e
$$;
