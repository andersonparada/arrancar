/** Las glosas de estos módulos no llevan nombres de personas: se muestran tal cual. */
const CON_GLOSA_SIN_NOMBRES = ['libro-de-compras.', 'cuentas-por-pagar.'];

/** Las de los demás pueden llevar el beneficiario o el custodio: se dice solo de qué módulo es. */
const SIN_NOMBRES: Record<string, string> = {
  bancos: 'Movimiento de Bancos',
  'caja-chica': 'Operación de Caja chica',
  'cuentas-por-liquidar': 'Operación de Cuentas por liquidar',
};

/** Lo que se lee de una partida conciliatoria, según el evento que la originó (sin nombres de terceros). */
export function descripcionDeConciliatoria(nombreDelEvento: string, glosa: string): string {
  if (CON_GLOSA_SIN_NOMBRES.some((prefijo) => nombreDelEvento.startsWith(prefijo))) return glosa;
  return SIN_NOMBRES[nombreDelEvento.split('.')[0]!] ?? 'Operación registrada';
}
