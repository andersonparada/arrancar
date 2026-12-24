/** Con más de tres, se nombran tres y se cuenta el resto: «A, B, C y 9 más». */
function enumerar(nombres: readonly string[]): string {
  if (nombres.length > 3) return `${nombres.slice(0, 3).join(', ')} y ${nombres.length - 3} más`;
  return `${nombres.slice(0, -1).join(', ')} y ${nombres.at(-1)}`;
}

/** Lo que dice el rechazo de una transferencia cuando faltan cuentas bancarias, y cómo seguir. */
export function quienesNoTienenCuenta(nombres: readonly string[]): string {
  const salida = 'Pague en cheque o en efectivo, o registre';
  if (nombres.length === 1) return `${nombres[0]} no tiene cuenta bancaria registrada. ${salida} su cuenta.`;
  return `${nombres.length} personas no tienen cuenta bancaria registrada: ${enumerar(nombres)}. ${salida} sus cuentas.`;
}
