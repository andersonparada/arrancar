import { eq, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioDeSaldosIniciales } from '../../aplicacion/puertos/puertos-de-saldos-iniciales.js';
import type { SaldoInicial, SaldoInicialId } from '../../dominio/saldo-inicial.js';
import { mapeadorDeSaldoInicial } from './saldo-inicial.mapeador.js';
import { saldosIniciales } from './saldos-iniciales.tablas.js';

/** La tabla tiene seguridad por empresa, localidad y grupo (RLS): ninguna consulta necesita filtrar por ellas. */
export class RepositorioDeSaldosInicialesDrizzle implements RepositorioDeSaldosIniciales {
  async buscar(id: SaldoInicialId): Promise<SaldoInicial | null> {
    const [fila] = await transaccionEnCurso().select().from(saldosIniciales).where(eq(saldosIniciales.id, id.valor));
    return fila ? mapeadorDeSaldoInicial.aEntidad(fila) : null;
  }

  async existeDeLaRelacion(relacionId: string): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .select({ id: saldosIniciales.id })
      .from(saldosIniciales)
      .where(eq(saldosIniciales.relacionId, relacionId))
      .limit(1);
    return filas.length > 0;
  }

  async agregar(saldo: SaldoInicial): Promise<void> {
    await transaccionEnCurso().insert(saldosIniciales).values(mapeadorDeSaldoInicial.aFila(saldo));
  }

  async guardar(saldo: SaldoInicial): Promise<void> {
    await transaccionEnCurso()
      .update(saldosIniciales)
      .set(mapeadorDeSaldoInicial.aFila(saldo))
      .where(eq(saldosIniciales.id, saldo.id.valor));
  }

  async eliminar(saldo: SaldoInicial): Promise<void> {
    await transaccionEnCurso().delete(saldosIniciales).where(eq(saldosIniciales.id, saldo.id.valor));
  }

  async reubicar(fechaDeCorte: string): Promise<void> {
    await transaccionEnCurso().execute(sql`select planilla.reubicar_saldos_iniciales(${fechaDeCorte}::date)`);
  }
}
