import { inArray } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { CuentasParaPartidas } from '../../aplicacion/puertos/puertos-de-partidas.js';
import type { Cuenta } from '../../dominio/cuenta.js';
import { mapeadorDeCuenta } from './cuenta.mapeador.js';
import { cuentas } from './cuentas.tablas.js';

/** Las cuentas de las líneas, en una sola consulta; la seguridad por empresa (RLS) limita lo que se ve. */
export class CuentasParaPartidasDrizzle implements CuentasParaPartidas {
  async buscarVarias(ids: readonly string[]): Promise<Cuenta[]> {
    if (ids.length === 0) return [];
    const filas = await transaccionEnCurso()
      .select()
      .from(cuentas)
      .where(inArray(cuentas.id, [...ids]));
    return filas.map(mapeadorDeCuenta.aEntidad);
  }
}
