-- PL-FT (docs/modulos/diseno-planilla.md §26): el historial de relaciones y condiciones de la persona, sin limitar por
-- alcance de localidad o grupo (como las funciones de 0024). Mide con el salario de cada fecha los períodos ya cerrados
-- y avisa de la relación anterior sin finiquito aunque quien calcula no vea esa localidad o ese grupo. La empresa sale de
-- `app.empresa_id`, nunca de un parámetro. Una fila por condición; una relación sin condiciones sale con ellas en nulo.
CREATE FUNCTION planilla.cadena_para_finiquito(trabajadores uuid[])
RETURNS TABLE (
  relacion_id uuid, trabajador_id uuid, fecha_de_inicio date, fecha_de_fin date, antiguedad_desde date,
  con_finiquito boolean, vigente_desde date, tipo_de_pago text, unidad_del_salario text, salario_base numeric
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT r.id, r.trabajador_id, r.fecha_de_inicio, r.fecha_de_fin, r.antiguedad_desde,
         EXISTS (SELECT 1 FROM planilla.recibos rc
                  WHERE rc.relacion_id = r.id AND rc.tipo_de_planilla = 'finiquito' AND rc.vigente),
         c.vigente_desde, c.tipo_de_pago, c.unidad_del_salario, c.salario_base
    FROM planilla.relaciones_laborales r
    LEFT JOIN planilla.condiciones c ON c.relacion_id = r.id
   WHERE r.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND r.trabajador_id = ANY (trabajadores)
   ORDER BY c.vigente_desde, c.id;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.cadena_para_finiquito(uuid[]) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.cadena_para_finiquito(uuid[]) TO arrancar_app;
