import { NotaAplicadaAlSaldoInicial } from '../../../dominio/errores-de-notas.js';
import type { DependenciasDeRecepciones } from './dependencias-de-recepciones.js';

/**
 * Lo que «ya está en los saldos iniciales» no vuelve a la bandeja mientras una nota de su factura esté aplicada a esa
 * mercadería: primero se anula la nota aplicada.
 * @throws NotaAplicadaAlSaldoInicial
 */
export async function exigirSinNotasAlSaldo(
  { saldosParaNotas }: Pick<DependenciasDeRecepciones, 'saldosParaNotas'>,
  { causa, facturaId }: { causa: string | null; facturaId: string },
): Promise<void> {
  if (causa !== 'saldos_iniciales') return;
  const numeros = await saldosParaNotas.notasAplicadasAlSaldo(facturaId);
  if (numeros.length > 0) throw new NotaAplicadaAlSaldoInicial(numeros);
}
