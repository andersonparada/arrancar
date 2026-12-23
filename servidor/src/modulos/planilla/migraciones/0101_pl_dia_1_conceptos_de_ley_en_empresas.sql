-- PL-DIA-1: los conceptos de ley nuevos (horas ordinarias y los dos complementos) en cada empresa que ya tiene sus
-- conceptos de sistema. Si la empresa usa el código en un concepto propio, entra como `HORA_ORD_2`; igual con el nombre.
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
        ('hora_ordinaria', 'HORA_ORD', 'Horas ordinarias', 'por_hora', 25),
        ('complemento_salario_minimo', 'COMPL_MINIMO', 'Complemento al salario mínimo', 'sistema', 35),
        ('complemento_al_jornal', 'COMPL_JORNAL', 'Complemento al jornal pactado', 'sistema', 36)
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
        empresa, codigo_libre, nombre_libre, 'ingreso', 'salario_ordinario', nuevo.clave, nuevo.forma, nuevo.orden,
        true, true, true, true, true, true, true
      );
    END LOOP;
  END LOOP;
END $$;
