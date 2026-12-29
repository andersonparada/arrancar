-- El último día del asueto de la empresa que cae en una planilla aprobada o pagada, haya llegado o no: al inactivarlo,
-- sigue valiendo hasta ese día para que siga contando como usado y no se pueda eliminar ni mover.
CREATE OR REPLACE FUNCTION planilla.ultimo_dia_pagado_del_asueto(asueto uuid)
RETURNS date
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT max(cuando)
    FROM planilla.asuetos_de_empresa a
    JOIN planilla.planillas p ON p.empresa_id = a.empresa_id AND p.estado IN ('aprobada', 'pagada')
     AND p.tipo IN ('ordinaria', 'complementaria')
   CROSS JOIN LATERAL planilla.dias_del_asueto(a, p.desde, p.hasta) AS cuando
   WHERE a.id = asueto AND a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND p.calculada_en >= coalesce(a.concedido_en, a.creado_en)
     AND p.calculada_en >= p.asuetos_de_empresa_desde
     AND EXISTS (SELECT 1 FROM planilla.con_el_asueto(a, p.grupo_de_pago_id, cuando));
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.ultimo_dia_pagado_del_asueto(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.ultimo_dia_pagado_del_asueto(uuid) TO arrancar_app;
