-- FEL-C13: la venta solo cambia de certificación cuando la SAT rechazó la que tenía, y únicamente por otra vigente,
-- del certificador y del mismo documento del libro. Lo demás sigue como en la 0001 (§25.17.5, `seguridad` H2).
CREATE OR REPLACE FUNCTION cuentas_por_cobrar.proteger_certificacion_de_venta() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF (old.certificacion_id IS NOT NULL AND new.certificacion_id IS DISTINCT FROM old.certificacion_id
      AND NOT EXISTS (
        SELECT 1
        FROM cuentas_por_cobrar.certificaciones_fel rechazada
        JOIN cuentas_por_cobrar.certificaciones_fel sustituta
          ON sustituta.documento_de_libro_id = rechazada.documento_de_libro_id
        WHERE rechazada.id = old.certificacion_id AND rechazada.estado_sat = 'rechazado'
          AND sustituta.id = new.certificacion_id AND sustituta.estado_sat = 'vigente'
          AND sustituta.medio = 'certificador'))
     OR (old.estado_fiscal IN ('certificado', 'aceptado', 'transcrito', 'importado')
         AND new.estado_fiscal IS DISTINCT FROM old.estado_fiscal
         AND NOT (old.estado_fiscal = 'certificado' AND new.estado_fiscal = 'aceptado'))
     OR (new.estado_fiscal = 'importado' AND old.estado_fiscal <> 'importado') THEN
    RAISE EXCEPTION 'certificacion_fel_inmutable' USING ERRCODE = 'AR002';
  END IF;
  RETURN new;
END $$;
