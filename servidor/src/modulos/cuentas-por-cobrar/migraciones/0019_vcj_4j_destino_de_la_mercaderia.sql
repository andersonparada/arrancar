ALTER TABLE "cuentas_por_cobrar"."ventas" ADD COLUMN "destino_de_la_mercaderia" text;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."ventas" ADD COLUMN "causa_del_destino" text;--> statement-breakpoint
-- Lo que ya estaba anulado toma la respuesta de su auditoria; una salida especial sin causa concreta queda sin
-- destino, no se inventa. Solo llena las columnas nuevas (no corrige el kardex) y corre como el dueño de la base.
WITH respuesta AS (
  SELECT DISTINCT ON (a.registro_id) a.registro_id, a.anterior->'mercaderia' AS m
    FROM core.auditoria a
   WHERE a.recurso = 'cuentas-por-cobrar.ventas' AND a.accion = 'anular'
     AND jsonb_typeof(a.anterior->'mercaderia') = 'object'
   ORDER BY a.registro_id, a.creado_en DESC
)
UPDATE cuentas_por_cobrar.ventas v
   SET destino_de_la_mercaderia = CASE WHEN (r.m->>'volvio')::boolean THEN 'volvio' ELSE r.m->>'causa' END,
       causa_del_destino = CASE
         WHEN (r.m->>'volvio')::boolean THEN NULL
         WHEN r.m->>'causa' = 'merma' THEN coalesce(r.m->>'causaConcreta', 'sin_causa_exceptuada')
         WHEN r.m->>'causa' = 'salida_especial' THEN r.m->>'causaConcreta' END
  FROM respuesta r
 WHERE r.registro_id = v.id::text AND v.estado = 'anulada'
   AND ((r.m->>'volvio')::boolean OR r.m->>'causa' IN ('error_de_registro', 'merma')
        OR (r.m->>'causa' = 'salida_especial' AND r.m->>'causaConcreta' IS NOT NULL));--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."ventas" ADD CONSTRAINT "ventas_destino_de_la_mercaderia_valido" CHECK ("cuentas_por_cobrar"."ventas"."destino_de_la_mercaderia" is null or "cuentas_por_cobrar"."ventas"."destino_de_la_mercaderia" in ('volvio', 'error_de_registro', 'merma', 'salida_especial'));--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."ventas" ADD CONSTRAINT "ventas_destino_solo_en_anulada" CHECK ("cuentas_por_cobrar"."ventas"."destino_de_la_mercaderia" is null or "cuentas_por_cobrar"."ventas"."estado" = 'anulada');--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."ventas" ADD CONSTRAINT "ventas_causa_segun_el_destino" CHECK (coalesce("cuentas_por_cobrar"."ventas"."destino_de_la_mercaderia" in ('merma', 'salida_especial'), false) = ("cuentas_por_cobrar"."ventas"."causa_del_destino" is not null));--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."ventas" ADD CONSTRAINT "ventas_causa_valida_para_el_destino" CHECK ("cuentas_por_cobrar"."ventas"."causa_del_destino" is null or ("cuentas_por_cobrar"."ventas"."destino_de_la_mercaderia" = 'merma' and "cuentas_por_cobrar"."ventas"."causa_del_destino" in ('perecedero_o_vencimiento', 'caso_fortuito', 'robo_o_hurto', 'sin_causa_exceptuada')) or ("cuentas_por_cobrar"."ventas"."destino_de_la_mercaderia" = 'salida_especial' and "cuentas_por_cobrar"."ventas"."causa_del_destino" in ('retiro_del_dueno', 'donacion', 'muestra')));