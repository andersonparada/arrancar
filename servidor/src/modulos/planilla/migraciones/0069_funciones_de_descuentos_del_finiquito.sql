-- PL-8f (docs/modulos/diseno-planilla.md §37): las funciones de los descuentos que usa el finiquito. Corre como el dueño de la
-- base. Reúne, sobre las versiones de PL-8d (causa del cierre, abonos), lo de PL-8f:
--
-- A. El candado de aprobación del finiquito corta en el mayor entre el fin de la planilla y el día en que se aprueba, en la
--    zona de Guatemala: el mismo corte que usaría un recálculo. Un embargo notificado entre el cálculo y la aprobación
--    bloquea la aprobación hasta recalcular. En la planilla ordinaria, el corte sigue siendo el fin de la planilla.
--
-- B. Las funciones que terminan o reabren descuentos devuelven también cómo estaban antes del cambio (`anterior`, con todos
--    los datos del DTO): quien aprueba puede no ver la localidad o el grupo del descuento y la auditoría no debe depender de
--    su seguridad por fila. Los embargos que termina el finiquito llevan la causa `planilla` (se reabren al anularlo).
--
-- D. `descuentos_de_la_planilla`: la clase y el beneficiario de los descuentos de las líneas de una planilla, para el evento de
--    aprobación de Contabilidad. Quien aprueba puede no ver la localidad o el grupo de un descuento (RLS) y el evento no
--    debe quedar incompleto ni fallar por eso.
--
-- C. `embargo_de_una_relacion_anterior`: solo un booleano, sin cifras ni juzgado, para el aviso de la ficha de quien recontrata
--    a una persona con un embargo de una relación anterior: lo ve quien ve la ficha aunque su alcance no incluya la
--    localidad o el grupo del embargo.

-- Los datos con que queda en la auditoría un descuento: los mismos nombres y datos del DTO. Solo la usan las funciones de abajo.
CREATE FUNCTION planilla.foto_de_descuento(d planilla.descuentos_programados)
RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path = pg_catalog, planilla
AS $$
  WITH sumas AS (
    SELECT
      coalesce((SELECT sum(l.monto)
                  FROM planilla.lineas_de_recibo l
                  JOIN planilla.recibos rc ON rc.id = l.recibo_id
                  JOIN planilla.planillas p ON p.id = rc.planilla_id
                 WHERE l.descuento_programado_id = d.id AND rc.vigente AND p.estado IN ('aprobada', 'pagada')), 0) AS descontado,
      coalesce((SELECT sum(a.monto) FROM planilla.abonos_y_reintegros a
                 WHERE a.descuento_id = d.id AND a.estado = 'vigente' AND a.tipo = 'abono'), 0) AS abonado,
      coalesce((SELECT sum(a.monto) FROM planilla.abonos_y_reintegros a
                 WHERE a.descuento_id = d.id AND a.estado = 'vigente' AND a.tipo = 'reintegro'), 0) AS reintegrado
  )
  SELECT jsonb_build_object(
    'id', d.id,
    'trabajadorId', d.trabajador_id,
    'localidadId', d.localidad_id,
    'grupoDePagoId', d.grupo_de_pago_id,
    'conceptoId', d.concepto_id,
    'clase', d.clase,
    'forma', d.forma,
    'cuota', d.cuota::text,
    'porcentaje', d.porcentaje::text,
    'montoTotal', d.monto_total::text,
    'descontado', s.descontado::text,
    'abonado', s.abonado::text,
    'reintegrado', s.reintegrado::text,
    'saldo', (d.monto_total - s.descontado - s.abonado + s.reintegrado)::text,
    'fechaDeInicio', d.fecha_de_inicio,
    'juzgado', d.juzgado,
    'expediente', d.expediente,
    'fechaDeNotificacion', d.fecha_de_notificacion,
    'beneficiarioTerceroId', d.beneficiario_tercero_id,
    'autorizacionEscrita', d.autorizacion_escrita,
    'alcanzaAguinaldoYBono14', d.alcanza_aguinaldo_y_bono14,
    'incluyeBonificacion', d.incluye_bonificacion,
    'alimentosAtrasadosDesde', d.alimentos_atrasados_desde,
    'enLaLiquidacion', d.en_la_liquidacion,
    'montoEnLaLiquidacion', d.monto_en_la_liquidacion::text,
    'alcanzaIndemnizacion', d.alcanza_indemnizacion,
    'subtipoDeDeuda', d.subtipo_de_deuda,
    'constanciaTipo', d.constancia_tipo,
    'constanciaNumero', d.constancia_numero,
    'constanciaFecha', d.constancia_fecha,
    'constanciaArchivoId', d.constancia_archivo_id,
    'periodosMinimosDelPlan', d.periodos_minimos_del_plan,
    'estado', d.estado,
    'terminadoPor', CASE
      WHEN d.cubierto_en_planilla_id IS NULL THEN NULL
      WHEN d.clase IN ('embargo_alimentos', 'embargo_comun')
           AND (d.monto_total IS NULL OR d.monto_total - s.descontado - s.abonado + s.reintegrado > 0)
        THEN 'fin_de_la_relacion'
      ELSE 'cubierto' END,
    'motivo', d.motivo,
    'formaDePago', d.forma_de_pago,
    'movimientoId', d.movimiento_id,
    'pagador', d.pagador,
    'fechaDePago', d.fecha_de_pago,
    'registradoPor', d.creado_por,
    'pagadoPor', d.pagado_por)
  FROM sumas s;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.foto_de_descuento(planilla.descuentos_programados) FROM PUBLIC;--> statement-breakpoint

-- A. El candado de aprobación.
CREATE OR REPLACE FUNCTION planilla.descuentos_cambiados_tras_calcular(planilla uuid)
RETURNS bigint
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT count(*)
    FROM planilla.planillas p
    JOIN planilla.descuentos_programados d ON d.empresa_id = p.empresa_id
   WHERE p.id = planilla
     AND p.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND p.tipo <> 'complementaria'
     AND d.actualizado_en > p.calculada_en
     AND d.fecha_de_inicio <= CASE
           WHEN p.tipo = 'finiquito' THEN greatest(p.hasta, (now() AT TIME ZONE 'America/Guatemala')::date)
           ELSE p.hasta END
     AND EXISTS (SELECT 1 FROM planilla.recibos rc
                  WHERE rc.planilla_id = p.id AND rc.trabajador_id = d.trabajador_id AND rc.vigente)
     AND (d.estado = 'vigente'
          OR EXISTS (SELECT 1 FROM planilla.lineas_de_recibo l
                       JOIN planilla.recibos rc ON rc.id = l.recibo_id
                      WHERE l.descuento_programado_id = d.id AND rc.planilla_id = p.id AND rc.vigente));
$$;--> statement-breakpoint

-- B. Terminar y reabrir con el registro de antes.
DROP FUNCTION planilla.terminar_descuentos_cubiertos(uuid);--> statement-breakpoint
CREATE FUNCTION planilla.terminar_descuentos_cubiertos(planilla uuid)
RETURNS TABLE (descuento_id uuid, anterior jsonb)
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  UPDATE planilla.descuentos_programados d
     SET estado = 'terminado', cubierto_en_planilla_id = planilla, causa_del_cierre = 'planilla',
         abono_que_cerro_id = NULL, actualizado_en = now()
    FROM planilla.descuentos_programados previo
   WHERE previo.id = d.id
     AND d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND d.estado = 'vigente'
     AND d.monto_total IS NOT NULL
     AND EXISTS (
       SELECT 1 FROM planilla.lineas_de_recibo l
         JOIN planilla.recibos rc ON rc.id = l.recibo_id
        WHERE l.descuento_programado_id = d.id AND rc.planilla_id = planilla AND rc.vigente)
     AND d.monto_total <= (
       SELECT coalesce(sum(l.monto), 0)
         FROM planilla.lineas_de_recibo l
         JOIN planilla.recibos rc ON rc.id = l.recibo_id
         JOIN planilla.planillas p ON p.id = rc.planilla_id
        WHERE l.descuento_programado_id = d.id AND rc.vigente AND p.estado IN ('aprobada', 'pagada'))
       + (SELECT coalesce(sum(CASE a.tipo WHEN 'abono' THEN a.monto ELSE -a.monto END), 0)
            FROM planilla.abonos_y_reintegros a
           WHERE a.descuento_id = d.id AND a.estado = 'vigente')
  RETURNING d.id, planilla.foto_de_descuento(previo);
$$;--> statement-breakpoint

DROP FUNCTION planilla.reabrir_descuentos_cubiertos(uuid);--> statement-breakpoint
CREATE FUNCTION planilla.reabrir_descuentos_cubiertos(planilla uuid)
RETURNS TABLE (descuento_id uuid, anterior jsonb)
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  UPDATE planilla.descuentos_programados d
     SET estado = 'vigente', cubierto_en_planilla_id = NULL, causa_del_cierre = NULL, abono_que_cerro_id = NULL,
         actualizado_en = now()
    FROM planilla.descuentos_programados previo
   WHERE previo.id = d.id
     AND d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND d.estado = 'terminado'
     AND (d.causa_del_cierre = 'planilla' AND d.cubierto_en_planilla_id = planilla
       OR (d.causa_del_cierre = 'abono'
           AND EXISTS (
             SELECT 1 FROM planilla.lineas_de_recibo l
               JOIN planilla.recibos rc ON rc.id = l.recibo_id
              WHERE l.descuento_programado_id = d.id AND rc.planilla_id = planilla)))
  RETURNING d.id, planilla.foto_de_descuento(previo);
$$;--> statement-breakpoint

-- Con `planilla.embargos.al_terminar_la_relacion = terminar`, al aprobar un finiquito se terminan los embargos vigentes de
-- quien se liquida, salvo que la persona siga con otra relación abierta. Guardan qué finiquito los terminó
-- (`cubierto_en_planilla_id`, causa `planilla`): anular el finiquito los vuelve a vigente con `reabrir_descuentos_cubiertos`.
CREATE FUNCTION planilla.terminar_embargos_al_fin_de_la_relacion(planilla uuid)
RETURNS TABLE (descuento_id uuid, anterior jsonb)
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  UPDATE planilla.descuentos_programados d
     SET estado = 'terminado', cubierto_en_planilla_id = planilla, causa_del_cierre = 'planilla',
         abono_que_cerro_id = NULL, actualizado_en = now()
    FROM planilla.descuentos_programados previo, planilla.recibos rc
    JOIN planilla.planillas p ON p.id = rc.planilla_id
   WHERE previo.id = d.id
     AND d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND p.id = planilla
     AND p.empresa_id = d.empresa_id
     AND p.tipo = 'finiquito'
     AND p.estado IN ('aprobada', 'pagada')
     AND rc.vigente
     AND rc.trabajador_id = d.trabajador_id
     AND d.clase IN ('embargo_alimentos', 'embargo_comun')
     AND d.estado = 'vigente'
     AND NOT EXISTS (
       SELECT 1 FROM planilla.relaciones_laborales r
        WHERE r.empresa_id = d.empresa_id
          AND r.trabajador_id = d.trabajador_id
          AND r.id <> rc.relacion_id
          AND (r.fecha_de_fin IS NULL OR r.fecha_de_fin > rc.periodo_hasta))
  RETURNING d.id, planilla.foto_de_descuento(previo);
$$;--> statement-breakpoint

-- C. El aviso de un embargo de una relación anterior: vigente, o terminado por el fin de la relación y con saldo sin cubrir.
-- Solo un booleano. Se consulta para una persona que quien mira ya ve, dentro de la empresa activa.
CREATE FUNCTION planilla.embargo_de_una_relacion_anterior(trabajador uuid, relacion_vigente_desde date)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT EXISTS (
    SELECT 1
      FROM planilla.descuentos_programados d
     WHERE d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND d.trabajador_id = trabajador
       AND d.clase IN ('embargo_alimentos', 'embargo_comun')
       AND d.fecha_de_inicio < relacion_vigente_desde
       AND (d.estado = 'vigente'
            OR (d.estado = 'terminado'
                AND EXISTS (SELECT 1 FROM planilla.planillas p
                             WHERE p.id = d.cubierto_en_planilla_id AND p.tipo = 'finiquito')
                AND (d.monto_total IS NULL
                     OR d.monto_total > coalesce((
                          SELECT sum(l.monto)
                            FROM planilla.lineas_de_recibo l
                            JOIN planilla.recibos rc ON rc.id = l.recibo_id
                            JOIN planilla.planillas p2 ON p2.id = rc.planilla_id
                           WHERE l.descuento_programado_id = d.id AND rc.vigente
                             AND p2.estado IN ('aprobada', 'pagada')), 0)))));
$$;--> statement-breakpoint

-- D. Los descuentos de las líneas de una planilla, sin depender del alcance de quien aprueba.
CREATE FUNCTION planilla.descuentos_de_la_planilla(planilla uuid)
RETURNS TABLE (descuento_id uuid, clase text, beneficiario_tercero_id uuid)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT d.id, d.clase, d.beneficiario_tercero_id
    FROM planilla.descuentos_programados d
   WHERE d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND EXISTS (
       SELECT 1 FROM planilla.lineas_de_recibo l
         JOIN planilla.recibos rc ON rc.id = l.recibo_id
        WHERE l.descuento_programado_id = d.id AND rc.planilla_id = planilla);
$$;--> statement-breakpoint

REVOKE EXECUTE ON FUNCTION planilla.descuentos_de_la_planilla(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.descuentos_de_la_planilla(uuid) TO arrancar_app;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.terminar_descuentos_cubiertos(uuid) FROM PUBLIC;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.reabrir_descuentos_cubiertos(uuid) FROM PUBLIC;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.terminar_embargos_al_fin_de_la_relacion(uuid) FROM PUBLIC;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.embargo_de_una_relacion_anterior(uuid, date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.terminar_descuentos_cubiertos(uuid) TO arrancar_app;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.reabrir_descuentos_cubiertos(uuid) TO arrancar_app;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.terminar_embargos_al_fin_de_la_relacion(uuid) TO arrancar_app;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.embargo_de_una_relacion_anterior(uuid, date) TO arrancar_app;
