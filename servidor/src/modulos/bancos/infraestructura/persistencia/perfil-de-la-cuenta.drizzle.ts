import { eq } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { PerfilDeLaCuenta } from '../../aplicacion/puertos/consultas-movimientos.js';
import { cuentasBancarias } from './cuentas-bancarias.tablas.js';

/**
 * El tipo de la cuenta, su moneda y su límite de crédito: lo que cambia las reglas de sus movimientos.
 * @throws RecursoNoEncontrado si la cuenta no existe o no es de la empresa.
 */
export async function perfilDeLaCuenta(cuentaBancariaId: string): Promise<PerfilDeLaCuenta> {
  const [fila] = await transaccionEnCurso()
    .select({
      tipo: cuentasBancarias.tipo,
      moneda: cuentasBancarias.moneda,
      limiteDeCredito: cuentasBancarias.limiteDeCredito,
    })
    .from(cuentasBancarias)
    .where(eq(cuentasBancarias.id, cuentaBancariaId));
  if (!fila) throw new RecursoNoEncontrado('La cuenta bancaria');
  return fila;
}
