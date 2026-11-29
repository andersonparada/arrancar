import { asc, inArray } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { CuentasParaPartidas } from '../../aplicacion/puertos/puertos-de-partidas.js';
import type { Cuenta } from '../../dominio/cuenta.js';
import { mapeadorDeCuenta } from './cuenta.mapeador.js';
import { cuentas } from './cuentas.tablas.js';

/**
 * Las cuentas de las líneas, en una sola consulta; la seguridad por empresa (RLS) limita lo que se ve. Se leen con
 * `FOR SHARE` (por id, para no interbloquear): así una cuenta no cambia de estado ni de tipo mientras la partida que
 * la usa no confirma.
 */
export class CuentasParaPartidasDrizzle implements CuentasParaPartidas {
  async buscarVarias(ids: readonly string[]): Promise<Cuenta[]> {
    if (ids.length === 0) return [];
    const filas = await transaccionEnCurso()
      .select()
      .from(cuentas)
      .where(inArray(cuentas.id, [...ids]))
      .orderBy(asc(cuentas.id))
      .for('share');
    return filas.map(mapeadorDeCuenta.aEntidad);
  }
}
