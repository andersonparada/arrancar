-- El IVA no acreditable ya asignado de una línea (CU-CT-b): la parte que completa la línea se queda con lo que falta,
-- para que el redondeo de las partes no deje centavos entre el gasto y `iva_no_acreditable`. Sin la RLS de localidades,
-- como `asignado_vigente`: otro operador pudo asignar una parte a otra localidad.
CREATE OR REPLACE FUNCTION cultivos.iva_asignado_vigente(linea uuid)
RETURNS numeric
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT coalesce(sum(a.iva_no_acreditable), 0) FROM cultivos.asignaciones a
   WHERE a.estado = 'vigente' AND a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND a.linea_de_documento_id = linea
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.iva_asignado_vigente(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cultivos.iva_asignado_vigente(uuid) TO arrancar_app;
