import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { NotasSinAplicarDrizzle } from './notas-sin-aplicar.drizzle.js';
import { saldosAlCorte } from './saldos-al-corte.sql.js';

const SIN_CORTE = '9999-12-31';

/**
 * Documentos con saldo (por pagar o a favor) y notas de Bancos marcadas sin aplicar de la empresa. Las notas se cuentan
 * como con «Compras ya pagadas» apagada: es lo que frena encenderla.
 */
export async function abiertosDeLaEmpresa(empresaId: string): Promise<number> {
  const { rows } = await transaccionEnCurso().execute(sql`
    with ${saldosAlCorte({ empresaId, corte: SIN_CORTE, fechaDeInicio: null })}
    select count(*)::int as abiertos from saldos s where s.saldo <> 0`);
  const notas = await new NotasSinAplicarDrizzle().notasSinAplicar({ empresaId, corte: SIN_CORTE, enElLibro: false });
  return (rows[0] as { abiertos: number }).abiertos + notas.length;
}
