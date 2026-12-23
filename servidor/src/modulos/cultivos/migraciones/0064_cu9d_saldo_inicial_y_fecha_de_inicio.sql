-- CU-9d: saldo inicial de un ciclo con cargos y fecha de inicio de la empresa (`diseno-cultivos.md`, «CU-9d: diseño de datos»).
-- Solo funciones. Las que leen tablas son `security definer`, acotadas a `app.empresa_id` y con `search_path` vacío: quien cambia la
-- fecha de inicio o cierra la carga puede no ver todas las localidades (S-1).

-- La fecha con que una fila del auxiliar cuenta en un saldo: si su hecho es anterior al inicio de la empresa, la del hecho (así lo anulado
-- suma cero en todo corte); si no, su fecha contable. No lee tablas ni fija `search_path`: así PostgreSQL la integra en la consulta. Sin
-- `STRICT`: si la empresa no tiene fecha de inicio, debe devolver la fecha contable y no un nulo.
CREATE FUNCTION cultivos.fecha_para_saldos(p_fecha date, p_hecho date, p_inicio date)
RETURNS date
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT CASE WHEN p_hecho < p_inicio THEN p_hecho ELSE p_fecha END
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.fecha_para_saldos(date, date, date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cultivos.fecha_para_saldos(date, date, date) TO arrancar_app;--> statement-breakpoint

-- Los saldos de los auxiliares, igual que en la `0052`, con la regla de la fecha en las filas de los ciclos.
CREATE OR REPLACE FUNCTION cultivos.saldos_de_auxiliares(p_fecha date)
RETURNS TABLE (rol text, llave uuid, etiqueta text, monto_centavos bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  WITH empresa AS (
    SELECT nullif(current_setting('app.empresa_id', true), '')::uuid AS id
  ),
  inicio AS (
    SELECT i.fecha_de_inicio AS dia FROM empresas.cargas_iniciales i WHERE i.empresa_id = (SELECT id FROM empresa)
  ),
  de_ciclos AS (
    SELECT CASE WHEN c.clase = 'formacion' THEN 'plantaciones_en_formacion' ELSE 'cultivos_en_proceso' END AS rol,
           c.cultivo_id AS llave,
           sum(round(k.monto * 100))::bigint AS monto
      FROM cultivos.costos_del_ciclo k
      JOIN cultivos.ciclos c ON c.id = k.ciclo_id AND c.empresa_id = k.empresa_id
     WHERE k.empresa_id = (SELECT id FROM empresa) AND cultivos.fecha_para_saldos(k.fecha, k.fecha_del_hecho, (SELECT dia FROM inicio)) <= p_fecha
     GROUP BY 1, 2
  ),
  de_la_bolsa AS (
    SELECT 'costos_agricolas_por_distribuir'::text AS rol, m.localidad_id AS llave, sum(round(m.monto * 100))::bigint AS monto
      FROM (
        SELECT a.localidad_id, a.monto FROM cultivos.asignaciones a
         WHERE a.empresa_id = (SELECT id FROM empresa) AND a.ciclo_id IS NULL AND a.estado = 'vigente' AND a.fecha <= p_fecha
        UNION ALL
        SELECT d.localidad_id, d.monto FROM cultivos.cargos_por_depreciacion d
         WHERE d.empresa_id = (SELECT id FROM empresa) AND d.ciclo_id IS NULL AND d.estado = 'vigente' AND d.fecha <= p_fecha
        UNION ALL
        SELECT r.localidad_id, -r.monto FROM cultivos.repartos r
         WHERE r.empresa_id = (SELECT id FROM empresa) AND r.estado = 'vigente' AND r.fecha <= p_fecha
      ) m
     GROUP BY m.localidad_id
  )
  SELECT s.rol, s.llave, coalesce(cu.nombre, lo.nombre, '') AS etiqueta, s.monto AS monto_centavos
    FROM (SELECT * FROM de_ciclos UNION ALL SELECT * FROM de_la_bolsa) s
    LEFT JOIN cultivos.cultivos cu ON cu.id = s.llave AND s.rol <> 'costos_agricolas_por_distribuir'
    LEFT JOIN empresas.localidades lo ON lo.id = s.llave AND s.rol = 'costos_agricolas_por_distribuir'
   WHERE s.monto <> 0
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.saldos_de_auxiliares(date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cultivos.saldos_de_auxiliares(date) TO arrancar_app;--> statement-breakpoint

-- Los registros vigentes de Cultivos con costo y fecha anterior a la dada, por tipo, con la fecha del primero. Manda la fecha real, que un mes
-- cerrado puede haber movido: en un pago de Bancos, la del movimiento; en una renta, la suya o el último día de su mes, la que sea menor. Una
-- compra va por su fecha de efecto: emitirla antes del inicio es válido.
CREATE FUNCTION cultivos.costos_antes_de(p_fecha date)
RETURNS TABLE (tipo text, cantidad integer, primera date)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  WITH empresa AS (
    SELECT nullif(current_setting('app.empresa_id', true), '')::uuid AS id
  ),
  registros AS (
    SELECT 'labor'::text AS tipo, l.fecha FROM cultivos.labores l
     WHERE l.empresa_id = (SELECT id FROM empresa) AND l.estado = 'vigente' AND l.fecha < p_fecha
       AND l.costo_de_jornales + l.carga_laboral > 0
    UNION ALL
    SELECT 'aplicacion', a.fecha FROM cultivos.aplicaciones a
     WHERE a.empresa_id = (SELECT id FROM empresa) AND a.estado = 'vigente' AND a.fecha < p_fecha
    UNION ALL
    SELECT s.tipo, s.fecha FROM (
      SELECT CASE g.origen WHEN 'linea_de_compra' THEN 'compra' WHEN 'movimiento_bancario' THEN 'pago' ELSE 'renta' END AS tipo,
             CASE g.origen WHEN 'movimiento_bancario' THEN g.fecha_del_origen
                           WHEN 'renta_en_especie' THEN least(g.fecha, (g.mes + interval '1 month' - interval '1 day')::date)
                           ELSE g.fecha END AS fecha
        FROM cultivos.asignaciones g
       WHERE g.empresa_id = (SELECT id FROM empresa) AND g.estado = 'vigente'
    ) s WHERE s.fecha < p_fecha
    UNION ALL
    SELECT 'depreciacion', d.fecha FROM cultivos.cargos_por_depreciacion d
     WHERE d.empresa_id = (SELECT id FROM empresa) AND d.estado = 'vigente' AND d.fecha < p_fecha
    UNION ALL
    SELECT 'reparto', r.fecha FROM cultivos.repartos r
     WHERE r.empresa_id = (SELECT id FROM empresa) AND r.estado = 'vigente' AND r.fecha < p_fecha
    UNION ALL
    SELECT 'cosecha', c.fecha FROM cultivos.cosechas c
     WHERE c.empresa_id = (SELECT id FROM empresa) AND c.estado = 'vigente' AND c.fecha < p_fecha
    UNION ALL
    SELECT 'perdida', p.fecha FROM cultivos.perdidas p
     WHERE p.empresa_id = (SELECT id FROM empresa) AND p.estado = 'vigente' AND p.fecha < p_fecha
    UNION ALL
    SELECT 'division', v.fecha FROM cultivos.divisiones_de_ciclo v
     WHERE v.empresa_id = (SELECT id FROM empresa) AND v.estado = 'vigente' AND v.fecha < p_fecha
    UNION ALL
    SELECT 'cierre', z.fecha FROM cultivos.cierres_de_ciclo z
     WHERE z.empresa_id = (SELECT id FROM empresa) AND z.estado = 'vigente' AND z.fecha < p_fecha
    UNION ALL
    SELECT 'inicio_de_produccion', t.fecha FROM cultivos.costos_del_ciclo t
     WHERE t.empresa_id = (SELECT id FROM empresa) AND t.origen = 'traslado_a_activo' AND NOT t.es_reversa AND t.fecha < p_fecha
       AND NOT EXISTS (SELECT 1 FROM cultivos.costos_del_ciclo x
                        WHERE x.origen = t.origen AND x.origen_id = t.origen_id AND x.ciclo_id = t.ciclo_id AND x.es_reversa)
  )
  SELECT g.tipo, count(*)::integer, min(g.fecha) FROM registros g GROUP BY g.tipo
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.costos_antes_de(date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cultivos.costos_antes_de(date) TO arrancar_app;--> statement-breakpoint

-- Lo que la revisión del cierre lista de los saldos iniciales, con un renglón por ciclo o por localidad:
--   compras_en_ciclo: compras anteriores cargadas a un ciclo con saldo, o nacido de una división en una localidad con saldos;
--   compras_en_bolsa: compras anteriores en la bolsa común de una localidad con saldos;
--   corte_distinto: ciclos cuyo corte no es el día anterior al inicio.
CREATE FUNCTION cultivos.revision_de_saldos_iniciales(p_inicio date)
RETURNS TABLE (hallazgo text, registro_id uuid, cantidad integer, corte date)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  WITH de_la_empresa AS (
    SELECT c.id, c.localidad_id, c.saldo_inicial_en, c.dividido_de_ciclo_id FROM cultivos.ciclos c
     WHERE c.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid AND c.estado <> 'anulado'
  ),
  con_saldo AS (
    SELECT DISTINCT e.localidad_id FROM de_la_empresa e WHERE e.saldo_inicial_en IS NOT NULL
  ),
  compras AS (
    SELECT a.ciclo_id, a.localidad_id FROM cultivos.asignaciones a
     WHERE a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND a.estado = 'vigente' AND a.origen = 'linea_de_compra' AND a.fecha_del_origen < p_inicio
       AND a.localidad_id IN (SELECT s.localidad_id FROM con_saldo s)
  )
  SELECT 'compras_en_ciclo'::text, e.id, count(*)::integer, NULL::date
    FROM compras a JOIN de_la_empresa e ON e.id = a.ciclo_id
   WHERE e.saldo_inicial_en IS NOT NULL OR e.dividido_de_ciclo_id IS NOT NULL
   GROUP BY e.id
  UNION ALL
  SELECT 'compras_en_bolsa', a.localidad_id, count(*)::integer, NULL FROM compras a WHERE a.ciclo_id IS NULL
   GROUP BY a.localidad_id
  UNION ALL
  SELECT 'corte_distinto', e.id, NULL, e.saldo_inicial_en FROM de_la_empresa e WHERE e.saldo_inicial_en <> p_inicio - 1
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.revision_de_saldos_iniciales(date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cultivos.revision_de_saldos_iniciales(date) TO arrancar_app;--> statement-breakpoint

-- Si el ciclo tuvo algo más que su saldo inicial, vigente o anulado. Una labor, una aplicación o una cosecha sin costo no deja fila en el
-- auxiliar: por eso se miran sus tablas. `security definer`: quien quita el saldo puede no ver la bodega de una cosecha.
CREATE FUNCTION cultivos.ciclo_con_registros_propios(p_ciclo uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  WITH empresa AS (
    SELECT nullif(current_setting('app.empresa_id', true), '')::uuid AS id
  )
  SELECT EXISTS (SELECT 1 FROM cultivos.costos_del_ciclo k
                  WHERE k.ciclo_id = p_ciclo AND k.empresa_id = (SELECT id FROM empresa) AND k.origen <> 'saldo_inicial')
      OR EXISTS (SELECT 1 FROM cultivos.labores l WHERE l.ciclo_id = p_ciclo AND l.empresa_id = (SELECT id FROM empresa))
      OR EXISTS (SELECT 1 FROM cultivos.aplicaciones a WHERE a.ciclo_id = p_ciclo AND a.empresa_id = (SELECT id FROM empresa))
      OR EXISTS (SELECT 1 FROM cultivos.cosechas c WHERE c.ciclo_id = p_ciclo AND c.empresa_id = (SELECT id FROM empresa))
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.ciclo_con_registros_propios(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cultivos.ciclo_con_registros_propios(uuid) TO arrancar_app;--> statement-breakpoint

-- Cuántas cosechas vigentes del ciclo entraron a la bodega en Q0.00. No cuentan las de formación, que van a valor de referencia, ni las de solo
-- subproductos. `security definer`: quien carga el saldo puede no ver la bodega de una cosecha.
CREATE FUNCTION cultivos.cosechas_sin_costo(p_ciclo uuid)
RETURNS integer
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT count(*)::integer FROM cultivos.cosechas c
   WHERE c.ciclo_id = p_ciclo AND c.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND c.estado = 'vigente' AND c.valuacion = 'costo' AND c.costo_total = 0
     AND EXISTS (SELECT 1 FROM cultivos.renglones_de_cosecha r WHERE r.cosecha_id = c.id AND r.papel <> 'subproducto')
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.cosechas_sin_costo(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cultivos.cosechas_sin_costo(uuid) TO arrancar_app;
