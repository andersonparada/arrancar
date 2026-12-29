-- PRO-5 (`PRODUCCION.md` §6.5 y §17): quien registra la compra, el flete o la rebaja puede no ver las bodegas de un lote.
-- Estas funciones corren como el dueño, con `search_path` vacío, y la empresa sale siempre de `app.empresa_id`.

-- Lo que falta registrar de una salida de un lote: sin documento, su costo propio; con él, su parte del reparto de ese
-- flete, rebaja o ajuste de costo. El monto es siempre el objetivo menos lo ya registrado. Interna.
CREATE FUNCTION produccion.diferencia_por_registrar(movimiento uuid, documento_de_costo uuid)
RETURNS numeric
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  WITH empresa AS (SELECT nullif(current_setting('app.empresa_id', true), '')::uuid AS id),
  registrado AS (
    SELECT coalesce(sum(x.monto), 0) AS monto
      FROM produccion.diferencias_de_costo x JOIN empresa e ON x.empresa_id = e.id
     WHERE x.movimiento_id = movimiento AND x.documento_de_costo_id IS NOT DISTINCT FROM documento_de_costo
  )
  SELECT CASE WHEN documento_de_costo IS NULL THEN
      coalesce((SELECT -m.costo_total - c.costo - r.monto
                  FROM produccion.consumos_de_orden c
                  JOIN inventarios.movimientos m ON m.id = c.movimiento_id AND m.empresa_id = c.empresa_id
                 WHERE c.movimiento_id = movimiento AND c.empresa_id = e.id AND m.vigente), 0)
    ELSE
      coalesce((SELECT sum(p.monto)
                  FROM inventarios.repartos_por_salida p
                  JOIN inventarios.documentos d ON d.id = p.documento_id AND d.empresa_id = p.empresa_id
                 WHERE p.documento_id = documento_de_costo AND p.movimiento_de_salida_id = movimiento
                   AND p.empresa_id = e.id AND d.estado = 'vigente'
                   AND d.clase IN ('costo_adicional', 'rebaja_de_costo')), 0) - r.monto
    END
    FROM empresa e CROSS JOIN registrado r
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION produccion.diferencia_por_registrar(uuid, uuid) FROM PUBLIC;--> statement-breakpoint

-- Anota lo que falta de unas salidas y unos documentos de costo, solo de lotes terminados y con entrada (lo de un lote en
-- que se perdió todo salió por su ajuste). Devuelve lo anotado: con eso Producción publica el evento de Contabilidad.
CREATE FUNCTION produccion.registrar_diferencias_de_costo(movimientos uuid[], documentos uuid[], evento uuid)
RETURNS TABLE (
  diferencia_id uuid, orden_id uuid, movimiento_id uuid, articulo_id uuid, tipo_de_inventario text,
  documento_de_costo_id uuid, fecha date, monto numeric, contrapartida text
)
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
  WITH empresa AS (
    SELECT nullif(current_setting('app.empresa_id', true), '')::uuid AS id
  ), pares AS (
    SELECT u.id AS movimiento, NULL::uuid AS documento FROM unnest(movimientos) AS u(id)
    UNION
    SELECT p.movimiento_de_salida_id, p.documento_id
      FROM inventarios.repartos_por_salida p JOIN empresa e ON p.empresa_id = e.id
     WHERE p.documento_id = ANY (documentos) OR p.movimiento_de_salida_id = ANY (movimientos)
    UNION
    SELECT x.movimiento_id, x.documento_de_costo_id
      FROM produccion.diferencias_de_costo x JOIN empresa e ON x.empresa_id = e.id
     WHERE x.documento_de_costo_id IS NOT NULL
       AND (x.documento_de_costo_id = ANY (documentos) OR x.movimiento_id = ANY (movimientos))
  ), faltantes AS (
    SELECT e.id AS empresa, o.id AS orden, c.movimiento_id AS movimiento, c.articulo_id AS articulo,
           m.tipo_de_inventario AS tipo, s.documento, greatest(coalesce(d.fecha, m.fecha), o.fecha) AS el_dia,
           produccion.diferencia_por_registrar(c.movimiento_id, s.documento) AS falta
      FROM pares s
      CROSS JOIN empresa e
      JOIN produccion.consumos_de_orden c ON c.movimiento_id = s.movimiento AND c.empresa_id = e.id
      JOIN produccion.ordenes o ON o.id = c.orden_id AND o.empresa_id = e.id
                               AND o.estado = 'terminada' AND o.documento_de_entrada_id IS NOT NULL
      JOIN inventarios.movimientos m ON m.id = c.movimiento_id AND m.empresa_id = e.id
      LEFT JOIN inventarios.documentos d ON d.id = s.documento AND d.empresa_id = e.id
  ), nuevas AS (
    INSERT INTO produccion.diferencias_de_costo
      (empresa_id, orden_id, evento_id, movimiento_id, documento_de_costo_id, fecha, monto, contrapartida)
    SELECT f.empresa, f.orden, evento, f.movimiento, f.documento, f.el_dia, f.falta,
           CASE WHEN f.documento IS NULL THEN 'inventario' ELSE 'variacion' END
      FROM faltantes f
     WHERE f.falta <> 0
     ORDER BY f.orden, f.movimiento, f.documento NULLS FIRST
    RETURNING id, orden_id, movimiento_id, documento_de_costo_id, fecha, monto, contrapartida
  )
  SELECT n.id, n.orden_id, n.movimiento_id, f.articulo, f.tipo, n.documento_de_costo_id, n.fecha, n.monto, n.contrapartida
    FROM nuevas n
    JOIN faltantes f ON f.movimiento = n.movimiento_id AND f.documento IS NOT DISTINCT FROM n.documento_de_costo_id
   ORDER BY n.orden_id, n.movimiento_id, n.documento_de_costo_id NULLS FIRST
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION produccion.registrar_diferencias_de_costo(uuid[], uuid[], uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION produccion.registrar_diferencias_de_costo(uuid[], uuid[], uuid) TO arrancar_app;--> statement-breakpoint

-- Producción no se apaga con costos por poner al día: apagada, nadie podría dejar su variación en cero (§4).
CREATE FUNCTION produccion.empresas_con_costos_por_poner_al_dia(cuenta uuid)
RETURNS integer
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' SET row_security = off AS $$
  SELECT count(*)::int
    FROM core.empresas e
   WHERE e.cuenta_id = cuenta
     AND e.cuenta_id = nullif(current_setting('app.cuenta_id', true), '')::uuid
     AND EXISTS (
       SELECT 1 FROM produccion.diferencias_de_costo x
         JOIN produccion.ordenes o ON o.id = x.orden_id AND o.empresa_id = x.empresa_id
        WHERE x.empresa_id = e.id AND x.actualizacion_id IS NULL AND o.estado = 'terminada'
        GROUP BY x.orden_id HAVING sum(x.monto) <> 0
     )
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION produccion.empresas_con_costos_por_poner_al_dia(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION produccion.empresas_con_costos_por_poner_al_dia(uuid) TO arrancar_app;
