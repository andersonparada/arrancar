-- CU-9 (respuesta del 2026-12-21, punto 5): los avisos de la revisión del cierre de la carga inicial no pueden quedar cortos
-- sin que nadie se entere cuando quien cierra no ve todas las localidades (S-1, R-10). Esta función `security definer`,
-- acotada a `app.empresa_id`, con `search_path` vacío y solo para `arrancar_app`, cuenta para toda la empresa; el caso de uso
-- nombra solo lo que el usuario ve (hasta 100) y cuenta el resto. No devuelve nombres ni montos.
CREATE OR REPLACE FUNCTION cultivos.resumen_de_carga_inicial(p_antes_de date)
RETURNS TABLE (ciclos_sin_saldo integer, plantaciones_sin_activo integer, ciclos_con_saldo integer, localidades integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  WITH empresa AS (
    SELECT nullif(current_setting('app.empresa_id', true), '')::uuid AS id
  )
  SELECT
    (SELECT count(*)::integer FROM cultivos.ciclos c
      WHERE c.empresa_id = (SELECT id FROM empresa)
        AND c.estado IN ('planificado', 'en_curso') AND c.saldo_inicial_en IS NULL
        AND coalesce(c.fecha_de_siembra, c.fecha_de_siembra_planeada) < p_antes_de),
    (SELECT count(*)::integer FROM cultivos.plantaciones p
      WHERE p.empresa_id = (SELECT id FROM empresa) AND p.estado = 'en_produccion' AND p.activo_fijo_id IS NULL),
    (SELECT count(*)::integer FROM cultivos.ciclos c
      WHERE c.empresa_id = (SELECT id FROM empresa) AND c.saldo_inicial_en IS NOT NULL),
    (SELECT count(*)::integer FROM empresas.localidades l WHERE l.empresa_id = (SELECT id FROM empresa))
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.resumen_de_carga_inicial(date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cultivos.resumen_de_carga_inicial(date) TO arrancar_app;
