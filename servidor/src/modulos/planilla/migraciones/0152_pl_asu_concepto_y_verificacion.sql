-- PL-ASU: el concepto «Trabajo en descanso o asueto» en cada empresa que ya tiene sus conceptos de sistema (si el
-- código o el nombre están usados, entra numerado) y, en la base, lo pagado con recargo tiene que ser una novedad de esas
-- horas. Los permisos de ejecución de la función no cambian.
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
        ('trabajo_en_descanso_o_asueto', 'TRAB_DESCANSO', 'Trabajo en descanso o asueto', 'sistema', 55)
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
        codigo_libre := nuevo.codigo || '_' || numero;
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
        empresa, codigo_libre, nombre_libre, 'ingreso', 'salario_extraordinario', nuevo.clave, nuevo.forma, nuevo.orden,
        true, true, true, false, true, false, true
      );
    END LOOP;
  END LOOP;
END $$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.verificar_asistencia_del_dia(asistencia uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  a record;
  descanso boolean;
  horas_en_revision boolean;
BEGIN
  SELECT x.*, d.fecha, d.estado AS estado_del_dia INTO a
    FROM planilla.asistencias_del_dia x JOIN planilla.dias_de_cuadrilla d ON d.id = x.dia_id
   WHERE x.id = asistencia;
  IF NOT FOUND THEN RETURN; END IF;

  IF EXISTS (SELECT 1 FROM planilla.revisiones_del_dia v
              WHERE v.asistencia_id = a.id AND v.vigente AND v.estado = 'atendida'
                AND NOT EXISTS (SELECT 1 FROM planilla.novedades n
                                 WHERE n.id = v.novedad_id AND n.estado = 'vigente'
                                   AND n.trabajador_id = a.trabajador_id
                                   AND (v.atencion <> 'pagada_aparte' OR n.clase = 'monto')
                                   AND (v.atencion <> 'pagada_con_recargo'
                                        OR n.clase = 'horas_en_descanso_o_asueto'))) THEN
    RAISE EXCEPTION USING ERRCODE = 'AR010', MESSAGE = 'revision_sin_su_pago';
  END IF;

  IF NOT a.vigente OR a.estado_del_dia <> 'vigente' THEN
    IF EXISTS (SELECT 1 FROM planilla.novedades n WHERE n.asistencia_del_dia_id = a.id AND n.estado = 'vigente') THEN
      RAISE EXCEPTION USING ERRCODE = 'AR010', MESSAGE = 'dia_sin_sus_novedades';
    END IF;
    RETURN;
  END IF;

  IF (SELECT coalesce(sum(r.parte), 0) FROM planilla.renglones_del_dia r
       WHERE r.asistencia_id = a.id AND r.vigente) > a.parte THEN
    RAISE EXCEPTION USING ERRCODE = 'AR010', MESSAGE = 'dia_no_cuadra';
  END IF;

  descanso := EXISTS (SELECT 1 FROM planilla.revisiones_del_dia v
                       WHERE v.asistencia_id = a.id AND v.vigente AND v.causa = 'descanso_o_asueto');
  horas_en_revision := EXISTS (SELECT 1 FROM planilla.revisiones_del_dia v
                                WHERE v.asistencia_id = a.id AND v.vigente AND v.causa <> 'descanso_o_asueto');

  IF EXISTS (
    SELECT 1
      FROM planilla.renglones_del_dia r
      JOIN planilla.tarjetas_del_dia t ON t.id = r.tarjeta_id
      JOIN planilla.formas_de_labor f ON f.id = t.forma_de_labor_id
      LEFT JOIN planilla.novedades n ON n.id = r.novedad_id AND n.estado = 'vigente'
        AND n.asistencia_del_dia_id = a.id AND n.fecha = a.fecha AND n.precio IS NOT DISTINCT FROM r.precio
     WHERE r.asistencia_id = a.id AND r.vigente
       AND (NOT t.vigente OR CASE
         WHEN r.precio_pendiente OR (r.forma = 'destajo' AND r.cantidad IS NULL) OR descanso
           THEN r.novedad_id IS NOT NULL
         WHEN a.con_sueldo AND NOT f.se_suma_al_dia AND r.forma <> 'hora'
           THEN r.novedad_id IS NOT NULL
         WHEN r.forma = 'destajo'
           THEN n.id IS NULL OR n.clase <> 'unidades' OR n.cantidad <> r.cantidad
         WHEN r.forma = 'dia'
           THEN n.id IS NULL OR n.clase <> 'dias' OR n.cantidad < (
             SELECT sum(o.parte) FROM planilla.renglones_del_dia o WHERE o.novedad_id = n.id AND o.vigente)
         ELSE (SELECT coalesce(sum(h.cantidad), 0) FROM planilla.novedades h
                WHERE h.asistencia_del_dia_id = a.id AND h.documento_de_origen_id = r.id AND h.estado = 'vigente'
                  AND h.clase = ANY (CASE WHEN a.con_sueldo THEN ARRAY['horas']
                                          ELSE ARRAY['horas', 'horas_ordinarias'] END))
              NOT BETWEEN (CASE WHEN horas_en_revision OR a.con_sueldo THEN 0 ELSE r.horas END) AND r.horas
       END)
  ) THEN
    RAISE EXCEPTION USING ERRCODE = 'AR010', MESSAGE = 'dia_sin_sus_novedades';
  END IF;
END $$;
