-- CXC-DG-G: cómo salió el dinero de un pago no se cambia después; ninguna ruta actualiza estas columnas.
CREATE TRIGGER pagos_columnas_fijas BEFORE UPDATE ON cuentas_por_pagar.pagos
  FOR EACH ROW EXECUTE FUNCTION core.proteger_columnas(
    'forma', 'retiro_id', 'del_dinero_guardado', 'clave_de_idempotencia', 'hash_del_contenido'
  );
