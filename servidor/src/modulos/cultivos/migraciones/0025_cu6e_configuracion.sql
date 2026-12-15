-- CU-6e: el recálculo de insumos guarda la fecha del hecho (la de la aplicación, no la del día en que llega el evento) y la configuración de las divisiones se audita sin depurar (`diseno-cultivos.md` §22.3).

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
      (empresa_id, ciclo_id, localidad_id, fecha, fecha_del_hecho, rubro_id, origen, origen_id, monto, es_reversa, parcela_id)
    VALUES (la_empresa, la_aplicacion.ciclo_id, la_aplicacion.localidad_id, fecha_del_recalculo, LEAST(la_aplicacion.fecha, fecha_del_recalculo), la_aplicacion.rubro_id,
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

-- Cambiar cómo se reparte el costo tardío de una división cambia el costo de los ciclos: su auditoría no se depura mientras exista la empresa.
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES
  ('cultivos.configuracion', 'Configuración auditada de Cultivos: decide cómo se reparte el costo entre ciclos divididos')
ON CONFLICT DO NOTHING;
