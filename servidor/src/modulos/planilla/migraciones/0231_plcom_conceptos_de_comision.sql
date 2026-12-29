-- PL-COM: los conceptos de sistema que acompañan a la comisión (su asueto, su sexta parte y su complemento al mínimo) en
-- cada empresa que ya tiene los suyos. La sexta parte y el asueto no cuentan para el mínimo, como la comisión.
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
        ('asueto_de_comision', 'ASUETO_COMIS', 'Asueto de la comisión', 'comision', 61, false),
        ('septimo_de_comision', 'SEPTIMO_COMIS', 'Séptimo día de la comisión', 'comision', 62, false),
        ('complemento_de_comision', 'COMPL_COMISION', 'Complemento al mínimo de la comisión', 'salario_ordinario', 63, true)
      ) AS v(clave, codigo, nombre, naturaleza, orden, para_el_minimo)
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
        codigo_libre := left(nuevo.codigo, 15 - length(numero::text)) || '_' || numero;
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
        empresa, codigo_libre, nombre_libre, 'ingreso', nuevo.naturaleza, nuevo.clave, 'sistema', nuevo.orden,
        true, true, true, true, true, nuevo.para_el_minimo, true
      );
    END LOOP;
  END LOOP;
END $$;
