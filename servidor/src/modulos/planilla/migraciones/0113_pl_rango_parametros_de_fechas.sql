-- PL-RANGO: `planillas` tiene columnas `desde` y `hasta`, y en una función SQL la columna gana al parámetro del mismo
-- nombre: el rango no se aplicaba. El tope del mes de un descuento sumaba todos los meses y los días sin DPI, todos los
-- años. Los parámetros van con el nombre de la función. Las firmas y los permisos de ejecución no cambian.
CREATE OR REPLACE FUNCTION planilla.descontado_de_los_descuentos(planilla uuid, trabajadores uuid[], desde date, hasta date)
RETURNS TABLE (descuento_id uuid, aprobado numeric, tomado numeric, en_el_mes numeric, en_finiquitos numeric)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT l.descuento_programado_id,
         coalesce(sum(l.monto) FILTER (WHERE p.estado IN ('aprobada', 'pagada')), 0),
         coalesce(sum(l.monto), 0),
         coalesce(sum(l.monto) FILTER (WHERE rc.periodo_hasta
             BETWEEN descontado_de_los_descuentos.desde AND descontado_de_los_descuentos.hasta
           AND (p.tipo <> 'finiquito' OR d.en_la_liquidacion IS NULL OR d.en_la_liquidacion = 'lo_que_falta_del_mes')), 0),
         coalesce(sum(l.monto) FILTER (WHERE p.tipo = 'finiquito'), 0)
    FROM planilla.lineas_de_recibo l
    JOIN planilla.recibos rc ON rc.id = l.recibo_id
    JOIN planilla.planillas p ON p.id = rc.planilla_id
    JOIN planilla.descuentos_programados d ON d.id = l.descuento_programado_id AND d.empresa_id = l.empresa_id
   WHERE l.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND rc.trabajador_id = ANY (trabajadores)
     AND rc.planilla_id <> planilla
     AND rc.vigente
     AND p.estado IN ('calculada', 'aprobada', 'pagada')
   GROUP BY l.descuento_programado_id;
$$;--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.dias_sin_documento_del_anio(planilla uuid, trabajadores uuid[], desde date, hasta date)
RETURNS TABLE (trabajador_id uuid, dias numeric)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT rc.trabajador_id, sum(rc.dias_pagados)
    FROM planilla.recibos rc
    JOIN planilla.planillas p ON p.id = rc.planilla_id
   WHERE rc.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND rc.trabajador_id = ANY (trabajadores)
     AND rc.planilla_id <> planilla
     AND rc.vigente
     AND rc.sin_documento
     AND p.estado IN ('aprobada', 'pagada')
     AND rc.periodo_hasta BETWEEN dias_sin_documento_del_anio.desde AND dias_sin_documento_del_anio.hasta
   GROUP BY rc.trabajador_id;
$$;--> statement-breakpoint
-- Este filtro tampoco se aplicaba, sin cambiar cifras: el cálculo solo mira las fechas que puede leer. Quien llama pide
-- ahora también los días previos al período.
CREATE OR REPLACE FUNCTION planilla.complementos_ya_pagados(planilla uuid, trabajadores uuid[], desde date, hasta date)
RETURNS TABLE (trabajador_id uuid, clave text, fecha date, monto numeric, tiempo_perdido numeric)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
  SELECT rc.trabajador_id, c.clave_de_sistema, l.fecha, pg_catalog.sum(l.monto),
         pg_catalog.sum(coalesce(l.tiempo_perdido, 0))
    FROM planilla.lineas_de_recibo l
    JOIN planilla.recibos rc ON rc.id = l.recibo_id
    JOIN planilla.planillas p ON p.id = rc.planilla_id
    JOIN planilla.conceptos c ON c.id = l.concepto_id
   WHERE rc.empresa_id = nullif(pg_catalog.current_setting('app.empresa_id', true), '')::uuid
     AND rc.trabajador_id = ANY (trabajadores)
     AND rc.planilla_id <> planilla
     AND rc.vigente
     AND p.estado IN ('aprobada', 'pagada')
     AND c.clave_de_sistema IN ('complemento_salario_minimo', 'complemento_al_jornal')
     AND l.fecha BETWEEN complementos_ya_pagados.desde AND complementos_ya_pagados.hasta
   GROUP BY rc.trabajador_id, c.clave_de_sistema, l.fecha;
$$;
