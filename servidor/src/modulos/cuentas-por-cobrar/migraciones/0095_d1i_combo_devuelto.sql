-- D1-i: lo devuelto de un combo va entero en la línea del combo y sus componentes llevan Q0.00. Aquí el neto del combo se
-- reparte entre ellos en proporción a lo vendido (por acumulados: el centavo sobrante queda en los últimos y la suma es
-- exacta), para que los renglones de la factura no sumen lo que ya volvió.
CREATE OR REPLACE FUNCTION cuentas_por_cobrar.ventas_para_ligar(p_ids uuid[])
RETURNS TABLE (venta jsonb)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
SET row_security = off
AS $$
DECLARE
  v_empresa uuid := nullif(current_setting('app.empresa_id', true), '')::uuid;
BEGIN
  PERFORM 1 FROM cuentas_por_cobrar.ventas v
    WHERE v.empresa_id = v_empresa AND v.id = ANY (p_ids) ORDER BY v.id FOR UPDATE;
  RETURN QUERY
  SELECT jsonb_build_object(
    'id', v.id, 'numero', coalesce(v.numero_impreso, v.numero::text), 'cajaId', v.caja_id,
    'clienteId', v.cliente_id, 'esDirecta', v.clase_de_caja = 'directa', 'fecha', v.fecha_de_entrega,
    'totalCentavos', ((v.total - x.devuelto) * 100)::bigint,
    'totalOriginalCentavos', (v.total * 100)::bigint,
    'localidadId', (SELECT c.localidad_id FROM cuentas_por_cobrar.cajas c
        WHERE c.empresa_id = v.empresa_id AND c.id = v.caja_id),
    'felExterna', v.motivo_de_control IS NOT DISTINCT FROM 'fel_externa',
    'soltadaEl', (SELECT max(d.fecha_de_anulacion) FROM cuentas_por_cobrar.regularizacion_ventas rv
        JOIN cuentas_por_cobrar.regularizaciones r ON r.empresa_id = rv.empresa_id AND r.id = rv.regularizacion_id
        JOIN libro_de_ventas.documentos d ON d.empresa_id = r.empresa_id AND d.id = r.documento_de_libro_id
       WHERE rv.empresa_id = v.empresa_id AND rv.venta_id = v.id AND NOT rv.vigente),
    'inscrita', v.inscrita_al_vender, 'regimenIva', v.regimen_iva, 'condicion', v.condicion,
    'motivo', CASE
      WHEN v.clase <> 'control' OR v.estado <> 'vigente' OR v.fecha_de_entrega IS NULL THEN 'no_disponible'
      WHEN EXISTS (SELECT 1 FROM cuentas_por_cobrar.regularizacion_ventas r
          WHERE r.empresa_id = v.empresa_id AND r.venta_id = v.id AND r.vigente) THEN 'ya_ligada'
      WHEN EXISTS (SELECT 1 FROM cuentas_por_cobrar.documentos c
          JOIN cuentas_por_cobrar.castigos k ON k.cargo_id = c.id AND k.estado = 'vigente'
         WHERE c.empresa_id = v.empresa_id AND c.venta_id = v.id) THEN 'con_castigo'
      WHEN NOT v.inscrita_al_vender THEN 'antes_de_la_inscripcion'
      WHEN x.devuelto > 0 THEN 'con_devolucion'
    END,
    'cargoId', cargo.id,
    -- La factura que ya la cubre: con ella se reconoce un «sí» que se envía otra vez.
    'ligadaA', (SELECT jsonb_build_object('documentoId', d.id, 'serie', d.serie, 'numero', d.numero,
          'autorizacion', d.autorizacion_fel, 'fecha', d.fecha_emision, 'totalCentavos', (d.total * 100)::bigint,
          'clienteId', d.cliente_id, 'ventas', (SELECT count(*) FROM cuentas_por_cobrar.regularizacion_ventas o
              WHERE o.empresa_id = r.empresa_id AND o.regularizacion_id = r.id))
        FROM cuentas_por_cobrar.regularizacion_ventas rv
        JOIN cuentas_por_cobrar.regularizaciones r ON r.empresa_id = rv.empresa_id AND r.id = rv.regularizacion_id
        JOIN libro_de_ventas.documentos d ON d.empresa_id = r.empresa_id AND d.id = r.documento_de_libro_id
       WHERE rv.empresa_id = v.empresa_id AND rv.venta_id = v.id AND rv.vigente AND d.estado = 'vigente'),
    'conSaldo', coalesce((cargo.total * 100)::bigint > 0 AND cargo.total
        > coalesce((SELECT sum(a.monto) FROM cuentas_por_cobrar.aplicaciones_de_cobros a
              WHERE a.cargo_id = cargo.id AND a.vigente), 0)
        + coalesce((SELECT sum(a.monto) FROM cuentas_por_cobrar.aplicaciones_de_abonos a
              WHERE a.cargo_id = cargo.id AND a.vigente), 0), false),
    'lineas', (
      WITH de_la_venta AS (
        SELECT l.*,
               l.total - coalesce((SELECT sum(ld.monto) FROM cuentas_por_cobrar.lineas_de_devolucion ld
                  JOIN cuentas_por_cobrar.devoluciones_de_venta dv
                    ON dv.empresa_id = ld.empresa_id AND dv.id = ld.devolucion_id AND dv.estado = 'vigente'
                 WHERE ld.empresa_id = l.empresa_id AND ld.linea_de_venta_id = l.id), 0) AS neto,
               sum(l.total) OVER (PARTITION BY l.linea_de_combo_id ORDER BY l.orden, l.id) AS hasta,
               sum(l.total) OVER (PARTITION BY l.linea_de_combo_id) AS del_grupo
          FROM cuentas_por_cobrar.lineas_de_venta l WHERE l.empresa_id = v.empresa_id AND l.venta_id = v.id
      )
      SELECT coalesce(jsonb_agg(jsonb_build_object(
          'tipo', l.tipo, 'claseFiscal', l.clase_fiscal, 'conceptoDeIngresoId', l.concepto_de_ingreso_id,
          'totalCentavos', CASE WHEN combo.id IS NULL THEN (l.neto * 100)::bigint
            ELSE (div(combo.neto * 100 * l.hasta, l.del_grupo)
              - div(combo.neto * 100 * (l.hasta - l.total), l.del_grupo))::bigint END,
          'esComponenteDeCombo', l.linea_de_combo_id IS NOT NULL) ORDER BY l.orden), '[]'::jsonb)
        FROM de_la_venta l LEFT JOIN de_la_venta combo ON combo.id = l.linea_de_combo_id),
    'pagos', (SELECT coalesce(jsonb_agg(jsonb_build_object(
          'id', p.id, 'medioId', p.medio_id, 'montoCentavos', (p.monto * 100)::bigint,
          'cobroId', (SELECT c.id FROM cuentas_por_cobrar.cobros c
              WHERE c.empresa_id = p.empresa_id AND c.pago_de_venta_id = p.id AND c.estado = 'vigente' LIMIT 1))
          ORDER BY p.id), '[]'::jsonb)
        FROM cuentas_por_cobrar.pagos_de_venta p WHERE p.empresa_id = v.empresa_id AND p.venta_id = v.id AND p.vigente)
  )
  FROM cuentas_por_cobrar.ventas v
 CROSS JOIN LATERAL (SELECT coalesce(sum(d.total), 0) AS devuelto FROM cuentas_por_cobrar.devoluciones_de_venta d
         WHERE d.empresa_id = v.empresa_id AND d.venta_id = v.id AND d.estado = 'vigente') x
  LEFT JOIN cuentas_por_cobrar.documentos cargo ON cargo.empresa_id = v.empresa_id AND cargo.venta_id = v.id
    AND cargo.origen = 'venta_de_control' AND cargo.estado = 'vigente'
  WHERE v.empresa_id = v_empresa AND v.id = ANY (p_ids)
  ORDER BY v.id;
END
$$;
