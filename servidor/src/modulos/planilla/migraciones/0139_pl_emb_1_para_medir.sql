-- PL-EMB-1, paso 4 (docs/modulos/diseno-planilla.md §43.5): lo que la medición de la disputa necesita de la base.
-- Corre como el dueño de la base. Las funciones `security definer` sacan la empresa de `app.empresa_id`.

-- A quién se le acreditó lo ya retenido de las líneas guardadas antes de este paso: el beneficiario del descuento, que ya
-- no podía cambiar una vez aplicado.
ALTER TABLE planilla.lineas_de_recibo DISABLE TRIGGER proteger_planilla_cerrada;--> statement-breakpoint
UPDATE planilla.lineas_de_recibo l SET beneficiario_acreditado_id = d.beneficiario_tercero_id
  FROM planilla.descuentos_programados d
 WHERE d.id = l.descuento_programado_id AND d.empresa_id = l.empresa_id AND d.beneficiario_tercero_id IS NOT NULL;--> statement-breakpoint
ALTER TABLE planilla.lineas_de_recibo ENABLE TRIGGER proteger_planilla_cerrada;--> statement-breakpoint

-- El tercero de la última retención aprobada de un descuento: el que tiene el haber en Contabilidad.
CREATE FUNCTION planilla.beneficiario_acreditado_de(descuento uuid)
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT l.beneficiario_acreditado_id
    FROM planilla.lineas_de_recibo l
    JOIN planilla.recibos rc ON rc.id = l.recibo_id
    JOIN planilla.planillas p ON p.id = rc.planilla_id
   WHERE l.descuento_programado_id = descuento AND l.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND l.beneficiario_acreditado_id IS NOT NULL AND p.estado IN ('aprobada', 'pagada')
   ORDER BY rc.periodo_hasta DESC, p.actualizado_en DESC
   LIMIT 1;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.beneficiario_acreditado_de(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.beneficiario_acreditado_de(uuid) TO arrancar_app;--> statement-breakpoint

-- Reemplaza a la de 0082: el tercero del evento contable es el acreditado en la línea, no el beneficiario de hoy. La
-- línea de una condonación o de un reintegro no lo lleva: toma el de la última retención aprobada.
CREATE OR REPLACE FUNCTION planilla.descuentos_de_las_lineas(planilla uuid)
RETURNS TABLE (linea_id uuid, descuento_id uuid, clase text, beneficiario_tercero_id uuid)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT l.id, d.id, d.clase,
         coalesce(l.beneficiario_acreditado_id, planilla.beneficiario_acreditado_de(d.id), d.beneficiario_tercero_id)
    FROM planilla.recibos rc
    JOIN planilla.lineas_de_recibo l ON l.recibo_id = rc.id
    LEFT JOIN planilla.novedades n ON n.id = l.novedad_id AND n.origen = 'descuentos'
    LEFT JOIN planilla.condonaciones c ON c.id = n.documento_de_origen_id
    LEFT JOIN planilla.abonos_y_reintegros a ON a.id = n.documento_de_origen_id
    JOIN planilla.descuentos_programados d ON d.id = coalesce(l.descuento_programado_id, c.descuento_id, a.descuento_id)
   WHERE rc.planilla_id = planilla
     AND rc.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid;
$$;--> statement-breakpoint

-- Las órdenes de embargo de esas personas que cuentan desde `desde_el`, con lo que de cada una no ha confirmado otra
-- persona (§43.5). Solo dice cuáles y por qué; lo demás de la orden lo lee la aplicación con su alcance.
CREATE FUNCTION planilla.embargos_para_medir(personas uuid[], desde_el date)
RETURNS TABLE (
  descuento_id uuid, trabajador_id uuid, lugar_sin_confirmar boolean, lo_que_pediria jsonb, fechas_propuestas jsonb,
  registrada_el date, sin_efecto_desde date
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT d.id, d.trabajador_id,
         s.fechas IS NOT NULL OR s.alta_sin_confirmar,
         s.pide, s.fechas,
         CASE WHEN s.alta_sin_confirmar THEN d.creado_en::date END,
         s.cese
    FROM planilla.descuentos_programados d
    CROSS JOIN LATERAL (
      SELECT
        coalesce(bool_or(a.tipo = 'alta_anterior') AND NOT bool_or(a.tipo = 'alta_anterior' AND a.estado = 'autorizada'), false)
          AS alta_sin_confirmar,
        (jsonb_agg(a.cambio -> 'nuevo') FILTER (WHERE a.estado = 'solicitada' AND a.tipo = 'corregir_lo_que_pide')) -> 0 AS pide,
        nullif(
          coalesce((jsonb_agg(a.cambio -> 'nuevo') FILTER (WHERE a.estado = 'solicitada' AND a.tipo = 'corregir_recepcion')) -> 0, '{}')
          || coalesce((jsonb_agg(a.cambio -> 'nuevo')
               FILTER (WHERE a.estado = 'solicitada' AND a.tipo = 'corregir_alimentos_atrasados')) -> 0, '{}'),
          '{}') AS fechas,
        min(CASE
              WHEN a.estado <> 'solicitada' THEN NULL
              WHEN a.tipo = 'anular' THEN date '0001-01-01'
              WHEN a.tipo = 'terminar' THEN coalesce(r.deja_de_retener_desde, r.recibida_el, date '0001-01-01')
            END) AS cese
        FROM planilla.autorizaciones_de_embargos a
        LEFT JOIN planilla.resoluciones_de_embargos r ON r.id = a.resolucion_id
       WHERE a.descuento_id = d.id
    ) s
   WHERE d.trabajador_id = ANY (personas) AND d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND d.clase IN ('embargo_alimentos', 'embargo_comun') AND planilla.orden_que_cuenta(d.id, desde_el);
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.embargos_para_medir(uuid[], date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.embargos_para_medir(uuid[], date) TO arrancar_app;
