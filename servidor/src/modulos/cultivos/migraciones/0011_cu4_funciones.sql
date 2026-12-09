-- CU-4: aplicaciones. Auditoría permanente y funciones `security definer` (`diseno-cultivos.md` §3.4, §5.17 y §5.19).
--
-- Corren como el dueño, con `search_path` vacío. La empresa sale de `app.empresa_id` (la fija la unidad de trabajo), nunca
-- de un parámetro. Ninguna devuelve montos: el oyente del recálculo llega con la RLS de quien registró la compra, que puede no
-- ver la localidad del ciclo (S-1).

-- La auditoría de las aplicaciones (registro fitosanitario para BPA y exportadores) no se depura mientras exista la empresa.
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES
  ('cultivos.aplicaciones', 'Registro fitosanitario de las aplicaciones de insumos: lo auditan exportadores y las buenas prácticas agrícolas (BPA)')
ON CONFLICT DO NOTHING;--> statement-breakpoint

-- Si el ciclo tiene algo registrado: costos, labores, aplicaciones o un presupuesto con monto (suma las aplicaciones de CU-4).
CREATE OR REPLACE FUNCTION cultivos.ciclo_con_movimientos(ciclo uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM cultivos.costos_del_ciclo c WHERE c.ciclo_id = ciclo)
      OR EXISTS (SELECT 1 FROM cultivos.labores l WHERE l.ciclo_id = ciclo)
      OR EXISTS (SELECT 1 FROM cultivos.aplicaciones a WHERE a.ciclo_id = ciclo)
      OR EXISTS (SELECT 1 FROM cultivos.renglones_de_presupuesto r WHERE r.ciclo_id = ciclo AND r.monto > 0)
$$;--> statement-breakpoint

-- Si algo depende del rubro: tipos de labor, presupuesto, labores, aplicaciones o costos.
CREATE OR REPLACE FUNCTION cultivos.rubro_en_uso(rubro uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM cultivos.tipos_de_labor t
                  WHERE t.rubro_id = rubro AND t.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid)
      OR EXISTS (SELECT 1 FROM cultivos.renglones_de_presupuesto r
                  WHERE r.rubro_id = rubro AND r.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid)
      OR EXISTS (SELECT 1 FROM cultivos.labores l
                  WHERE l.rubro_id = rubro AND l.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid)
      OR EXISTS (SELECT 1 FROM cultivos.aplicaciones a
                  WHERE a.rubro_id = rubro AND a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid)
      OR EXISTS (SELECT 1 FROM cultivos.costos_del_ciclo c
                  WHERE c.rubro_id = rubro AND c.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid)
$$;--> statement-breakpoint

-- Las aplicaciones vigentes con insumos que salieron por esos movimientos de Inventarios, y el estado de su ciclo.
-- Solo ids y estados: ningún monto.
CREATE OR REPLACE FUNCTION cultivos.aplicaciones_de_movimientos(ids uuid[])
RETURNS TABLE (
  movimiento_id uuid, aplicacion_id uuid, ciclo_id uuid, localidad_id uuid, cultivo_id uuid,
  clase_de_ciclo text, estado_del_ciclo text
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT r.movimiento_id, a.id, a.ciclo_id, a.localidad_id, c.cultivo_id, c.clase, c.estado
    FROM cultivos.renglones_de_aplicacion r
    JOIN cultivos.aplicaciones a ON a.id = r.aplicacion_id AND a.empresa_id = r.empresa_id
    JOIN cultivos.ciclos c ON c.id = a.ciclo_id AND c.empresa_id = a.empresa_id
   WHERE r.movimiento_id = ANY (ids)
     AND r.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND a.estado = 'vigente'
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.aplicaciones_de_movimientos(uuid[]) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cultivos.aplicaciones_de_movimientos(uuid[]) TO arrancar_app;--> statement-breakpoint

-- Registra la diferencia que Inventarios recalculó para un insumo aplicado. Inserta solo la fila de
-- `recalculos_de_insumos`, la del auxiliar (si el ciclo está abierto) y cambia el costo del renglón y de la aplicación;
-- nada más. Bloquea primero la aplicación y luego el ciclo (el mismo orden de anular). Idempotente por (movimiento, evento). Devuelve: al_ciclo, a_variacion, repetido o no_encontrado.
CREATE OR REPLACE FUNCTION cultivos.registrar_recalculo_de_insumo(
  aplicacion uuid, movimiento uuid, evento uuid, fecha_del_recalculo date, diferencia_del_costo numeric)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  la_empresa uuid := nullif(current_setting('app.empresa_id', true), '')::uuid;
  la_aplicacion cultivos.aplicaciones%ROWTYPE;
  el_estado text;
  el_tratamiento text;
  el_recalculo uuid;
BEGIN
  IF diferencia_del_costo = 0 THEN RETURN 'no_encontrado'; END IF;
  SELECT a.* INTO la_aplicacion FROM cultivos.aplicaciones a
   WHERE a.id = aplicacion AND a.empresa_id = la_empresa AND a.estado = 'vigente' FOR UPDATE;
  IF NOT FOUND OR NOT EXISTS (
       SELECT 1 FROM cultivos.renglones_de_aplicacion r
        WHERE r.aplicacion_id = aplicacion AND r.movimiento_id = movimiento AND r.empresa_id = la_empresa)
  THEN RETURN 'no_encontrado'; END IF;
  SELECT c.estado INTO el_estado FROM cultivos.ciclos c
   WHERE c.id = la_aplicacion.ciclo_id AND c.empresa_id = la_empresa FOR UPDATE;
  IF EXISTS (SELECT 1 FROM cultivos.recalculos_de_insumos x
              WHERE x.movimiento_id = movimiento AND x.evento_id = evento AND x.empresa_id = la_empresa)
  THEN RETURN 'repetido'; END IF;
  el_tratamiento := CASE WHEN el_estado IN ('planificado', 'en_curso') THEN 'al_ciclo' ELSE 'a_variacion' END;
  INSERT INTO cultivos.recalculos_de_insumos
    (empresa_id, aplicacion_id, localidad_id, movimiento_id, evento_id, fecha, diferencia, tratamiento, articulo_id)
  SELECT la_empresa, aplicacion, la_aplicacion.localidad_id, movimiento, evento, fecha_del_recalculo,
         diferencia_del_costo, el_tratamiento, r.articulo_id
    FROM cultivos.renglones_de_aplicacion r
   WHERE r.aplicacion_id = aplicacion AND r.movimiento_id = movimiento AND r.empresa_id = la_empresa
  RETURNING id INTO el_recalculo;
  IF el_tratamiento = 'al_ciclo' THEN
    INSERT INTO cultivos.costos_del_ciclo
      (empresa_id, ciclo_id, localidad_id, fecha, rubro_id, origen, origen_id, monto, es_reversa, parcela_id)
    VALUES (la_empresa, la_aplicacion.ciclo_id, la_aplicacion.localidad_id, fecha_del_recalculo, la_aplicacion.rubro_id,
            'recalculo_de_insumos', el_recalculo, diferencia_del_costo, false, la_aplicacion.parcela_id);
  END IF;
  UPDATE cultivos.renglones_de_aplicacion r SET costo = r.costo + diferencia_del_costo, actualizado_en = now(), actualizado_por = nullif(current_setting('app.usuario_id', true), '')::uuid
   WHERE r.aplicacion_id = aplicacion AND r.movimiento_id = movimiento AND r.empresa_id = la_empresa;
  UPDATE cultivos.aplicaciones a SET costo_total = a.costo_total + diferencia_del_costo, actualizado_en = now(), actualizado_por = nullif(current_setting('app.usuario_id', true), '')::uuid
   WHERE a.id = aplicacion AND a.empresa_id = la_empresa;
  RETURN el_tratamiento;
END
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.registrar_recalculo_de_insumo(uuid, uuid, uuid, date, numeric) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cultivos.registrar_recalculo_de_insumo(uuid, uuid, uuid, date, numeric) TO arrancar_app;
