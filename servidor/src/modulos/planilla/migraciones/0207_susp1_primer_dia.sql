-- SUSP-1: el concepto «Primer día de incapacidad (a cargo del patrono)» en cada empresa que ya tiene sus conceptos de
-- sistema; lo ya pagado de ese día, para no pagarlo dos veces; y esas fechas pagadas, para que el promedio de las
-- prestaciones no las cuente como suspendidas.
DO $$
DECLARE
  nuevo record;
  empresa uuid;
  codigo_libre text;
  nombre_libre text;
  numero integer;
BEGIN
  FOR nuevo IN
    SELECT *
      FROM (VALUES
        ('primer_dia_de_incapacidad', 'PRIMER_DIA_INCAP', 'Primer día de incapacidad (a cargo del patrono)', 'sistema', 52)
      ) AS v(clave, codigo, nombre, forma, orden)
  LOOP
    FOR empresa IN
      SELECT DISTINCT c.empresa_id
        FROM planilla.conceptos c
       WHERE c.clave_de_sistema IS NOT NULL
         AND NOT EXISTS (SELECT 1 FROM planilla.conceptos y
                          WHERE y.empresa_id = c.empresa_id AND y.clave_de_sistema = nuevo.clave)
    LOOP
      codigo_libre := nuevo.codigo;
      numero := 2;
      WHILE EXISTS (SELECT 1 FROM planilla.conceptos WHERE empresa_id = empresa AND codigo = codigo_libre) LOOP
        codigo_libre := left(nuevo.codigo, 15 - length(numero::text)) || '_' || numero;
        numero := numero + 1;
      END LOOP;
      nombre_libre := nuevo.nombre;
      numero := 2;
      WHILE EXISTS (SELECT 1 FROM planilla.conceptos
                     WHERE empresa_id = empresa AND core.nombre_normalizado(nombre) = core.nombre_normalizado(nombre_libre)) LOOP
        nombre_libre := nuevo.nombre || ' ' || numero;
        numero := numero + 1;
      END LOOP;
      INSERT INTO planilla.conceptos (
        empresa_id, codigo, nombre, tipo, naturaleza, clave_de_sistema, forma_de_calculo, orden_en_recibo,
        afecta_seguridad_social, afecta_isr, afecta_indemnizacion, afecta_aguinaldo_bono14, afecta_vacaciones,
        cuenta_para_minimo, afecta_base_embargable
      ) VALUES (
        empresa, codigo_libre, nombre_libre, 'ingreso', 'salario_ordinario', nuevo.clave, nuevo.forma, nuevo.orden,
        true, true, true, true, true, true, true
      );
    END LOOP;
  END LOOP;
END $$;--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.septimo_y_asueto_ya_pagados(planilla uuid, trabajadores uuid[], desde date, hasta date)
RETURNS TABLE (trabajador_id uuid, clave text, semana_desde date, monto numeric, cantidad numeric)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT rc.trabajador_id, c.clave_de_sistema, l.semana_desde, sum(l.monto),
         greatest(sum(l.cantidad) FILTER (WHERE p.tipo = 'ordinaria'),
                  max(l.cantidad) FILTER (WHERE p.tipo <> 'ordinaria'))
    FROM planilla.lineas_de_recibo l
    JOIN planilla.recibos rc ON rc.id = l.recibo_id
    JOIN planilla.planillas p ON p.id = rc.planilla_id
    JOIN planilla.conceptos c ON c.id = l.concepto_id
   WHERE rc.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND rc.trabajador_id = ANY (trabajadores)
     AND rc.planilla_id <> septimo_y_asueto_ya_pagados.planilla
     AND rc.vigente
     AND p.estado IN ('aprobada', 'pagada')
     AND l.semana_desde BETWEEN septimo_y_asueto_ya_pagados.desde - 6 AND septimo_y_asueto_ya_pagados.hasta
     AND (c.clave_de_sistema = 'septimo_dia'
          OR (c.clave_de_sistema = 'asueto_pagado'
              AND rc.periodo_hasta BETWEEN septimo_y_asueto_ya_pagados.desde AND septimo_y_asueto_ya_pagados.hasta
              AND rc.grupo_de_pago_id = (SELECT propia.grupo_de_pago_id FROM planilla.planillas propia
                                          WHERE propia.id = septimo_y_asueto_ya_pagados.planilla)))
   GROUP BY rc.trabajador_id, c.clave_de_sistema, l.semana_desde
   UNION ALL
  -- El primer día de incapacidad es de una fecha y de la persona, lo pagara el grupo que fuera: la tercera columna trae
  -- la fecha. El asueto con fecha (solo se guarda dentro de una suspensión) pudo ser ese primer día: va con clave propia,
  -- aparte de su suma por semana.
  SELECT rc.trabajador_id,
         CASE c.clave_de_sistema WHEN 'asueto_pagado' THEN 'asueto_en_suspension' ELSE c.clave_de_sistema END,
         l.fecha, sum(l.monto), sum(l.cantidad)
    FROM planilla.lineas_de_recibo l
    JOIN planilla.recibos rc ON rc.id = l.recibo_id
    JOIN planilla.planillas p ON p.id = rc.planilla_id
    JOIN planilla.conceptos c ON c.id = l.concepto_id
   WHERE rc.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND rc.trabajador_id = ANY (trabajadores)
     AND rc.planilla_id <> septimo_y_asueto_ya_pagados.planilla
     AND rc.vigente
     AND p.estado IN ('aprobada', 'pagada')
     AND (c.clave_de_sistema = 'primer_dia_de_incapacidad' OR (c.clave_de_sistema = 'asueto_pagado' AND l.monto > 0))
     AND l.fecha BETWEEN septimo_y_asueto_ya_pagados.desde - 6 AND septimo_y_asueto_ya_pagados.hasta
   GROUP BY rc.trabajador_id, c.clave_de_sistema, l.fecha;
$$;--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.ausencias_para_finiquito(trabajadores uuid[])
RETURNS TABLE (trabajador_id uuid, fecha date, cantidad numeric, suspension boolean, igss boolean, fecha_ancla date)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT n.trabajador_id, n.fecha, n.cantidad,
         coalesce(n.motivo_de_ausencia IN ('suspension_igss', 'suspension_sin_cobertura_igss'), false),
         coalesce(n.motivo_de_ausencia = 'suspension_igss', false),
         g.fecha_ancla
    FROM planilla.novedades n
    JOIN planilla.grupos_de_pago g ON g.id = n.grupo_de_pago_id
   WHERE n.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND n.trabajador_id = ANY (trabajadores)
     AND n.estado = 'vigente'
     AND (n.clase IN ('dias', 'horas_ordinarias', 'unidades')
          OR (n.clase = 'ausencia'
              AND n.motivo_de_ausencia IN ('suspension_igss', 'suspension_sin_cobertura_igss', 'permiso_con_goce')))
   UNION ALL
  -- Las fechas de una suspensión que sí se pagaron (primer día de la incapacidad y asueto): cuentan como día pagado.
  SELECT rc.trabajador_id, l.fecha, l.cantidad, false, false, g.fecha_ancla
    FROM planilla.lineas_de_recibo l
    JOIN planilla.recibos rc ON rc.id = l.recibo_id
    JOIN planilla.planillas p ON p.id = rc.planilla_id
    JOIN planilla.conceptos c ON c.id = l.concepto_id
    JOIN planilla.grupos_de_pago g ON g.id = rc.grupo_de_pago_id
   WHERE rc.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND rc.trabajador_id = ANY (trabajadores)
     AND rc.vigente
     AND p.estado IN ('aprobada', 'pagada')
     AND c.clave_de_sistema IN ('primer_dia_de_incapacidad', 'asueto_pagado')
     AND l.fecha IS NOT NULL
     AND l.monto > 0
   ORDER BY 2;
$$;
