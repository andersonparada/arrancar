-- VYC-E2 (docs/modulos/diseno-ventas-y-caja.md, §24.8-P, §25.3 y §25.10): la auditoría permanente de la cartera y las
-- dos funciones de lectura de las numeraciones. Corre como el dueño (sin RLS: las tablas usan `enable` y no `force`).

-- 1. Auditoría permanente: no se depura mientras exista la empresa (catálogo del core).
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES
  ('cuentas-por-cobrar.cobros', 'Conservación de libros y documentos (Código de Comercio art. 382; Código Tributario, por confirmar)'),
  ('cuentas-por-cobrar.castigos', 'Conservación de libros y documentos (Código de Comercio art. 382; Código Tributario, por confirmar)'),
  ('cuentas-por-cobrar.documentos', 'Conservación de libros y documentos (Código de Comercio art. 382; Código Tributario, por confirmar)'),
  ('cuentas-por-cobrar.devoluciones', 'Conservación de libros y documentos (Código de Comercio art. 382; Código Tributario, por confirmar)'),
  ('cuentas-por-cobrar.ajustes', 'Conservación de libros y documentos (Código de Comercio art. 382; Código Tributario, por confirmar)'),
  ('cuentas-por-cobrar.cruces', 'Conservación de libros y documentos (Código de Comercio art. 382; Código Tributario, por confirmar)')
ON CONFLICT DO NOTHING;--> statement-breakpoint

-- 2. `numeracion_en_uso` (§25.9, `seguridad` H1): «tiene documentos» no puede depender de la RLS de quien pregunta,
-- porque ventas y cobros se ven por caja. Devuelve solo el booleano y solo mira la empresa de la transacción
-- (`app.empresa_id`, nunca un parámetro): un id de otra empresa da `false` y no revela nada.
CREATE FUNCTION cuentas_por_cobrar.numeracion_en_uso(p_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM cuentas_por_cobrar.ventas v
     WHERE v.numeracion_id = p_id AND v.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
  ) OR EXISTS (
    SELECT 1 FROM cuentas_por_cobrar.cobros c
     WHERE c.numeracion_id = p_id AND c.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
  );
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cuentas_por_cobrar.numeracion_en_uso(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cuentas_por_cobrar.numeracion_en_uso(uuid) TO arrancar_app;--> statement-breakpoint

-- 3. `continuidad_de_numeracion` (§25.10, SEG-NC4 a): el reporte de control siempre sale completo aunque quien lo pide
-- no vea todas las cajas. Solo devuelve agregados de la numeración y el año pedidos, en la empresa de la transacción:
-- primero, último, emitidos, vigentes, anulados, cuántos faltan y los primeros 1000 faltantes. Sin clientes, montos
-- ni cajas. Cuenta ventas y cobros (un cobro rechazado sigue siendo un número emitido y vigente).
CREATE FUNCTION cuentas_por_cobrar.continuidad_de_numeracion(p_numeracion uuid, p_anio integer)
RETURNS TABLE (
  primero integer, ultimo integer, emitidos integer, vigentes integer, anulados integer,
  cantidad_de_faltantes integer, faltantes integer[]
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  WITH numeros AS (
    SELECT v.numero, (v.estado = 'anulada') AS anulado FROM cuentas_por_cobrar.ventas v
     WHERE v.numeracion_id = p_numeracion AND v.anio_de_numero = p_anio
       AND v.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
    UNION ALL
    SELECT c.numero, (c.estado = 'anulado') FROM cuentas_por_cobrar.cobros c
     WHERE c.numeracion_id = p_numeracion AND c.anio_de_numero = p_anio
       AND c.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
  ), resumen AS (
    SELECT min(numero) AS primero, max(numero) AS ultimo, count(*) AS total,
           count(*) FILTER (WHERE anulado) AS anulados, count(DISTINCT numero) AS distintos
      FROM numeros
  )
  SELECT r.primero, r.ultimo, r.total::integer, (r.total - r.anulados)::integer, r.anulados::integer,
         coalesce(r.ultimo - r.primero + 1 - r.distintos, 0)::integer,
         coalesce(array(
           SELECT g FROM generate_series(r.primero, r.ultimo) g
            WHERE NOT EXISTS (SELECT 1 FROM numeros n WHERE n.numero = g) ORDER BY g LIMIT 1000
         ), '{}'::integer[])
    FROM resumen r;
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cuentas_por_cobrar.continuidad_de_numeracion(uuid, integer) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cuentas_por_cobrar.continuidad_de_numeracion(uuid, integer) TO arrancar_app;
