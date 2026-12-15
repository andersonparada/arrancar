/** El error del servidor de un campo de un concepto del puesto (`conceptos.N.valor`), o `undefined` si no hay. */
export function errorDelConcepto(
  errores: Record<string, string>,
  indice: number,
  campo: 'valor' | 'cantidad',
): string | undefined {
  return errores[`conceptos.${indice}.${campo}`];
}

/** Los errores de conceptos que no se pueden mostrar en una fila (por ejemplo, sin permiso de ver montos). */
export function erroresGeneralesDeConceptos(errores: Record<string, string>, verMontos: boolean): string[] {
  if (verMontos) return [];
  return Object.entries(errores)
    .filter(([campo]) => campo.startsWith('conceptos.'))
    .map(([, mensaje]) => mensaje);
}
