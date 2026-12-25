import type { ErrorEsperado } from '../../../../core/compartido/dominio/errores.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import { causasDeCostoSalido, SaldoInicialConCostoSalido } from '../../../dominio/costo-salido-del-ciclo.js';
import { CicloNoAbierto } from '../../../dominio/errores-de-ciclos.js';
import { SaldoInicialConComprasYaContadas } from '../../../dominio/errores-de-ya-contado.js';
import type { ReferenciasDeSaldoInicial } from '../../puertos/carga-inicial.js';
import type { FilasDelCiclo } from './filas-del-saldo-inicial.js';

/**
 * Por qué no se puede cambiar el saldo inicial de este ciclo, o `null`: que no esté abierto o que ya haya salido costo de
 * él. La usan las acciones y la lectura, para que no se contradigan.
 */
export async function impedimentoDelCiclo(
  referencias: ReferenciasDeSaldoInicial,
  entrada: { ciclo: Ciclo; filas: FilasDelCiclo['filas'] },
): Promise<ErrorEsperado | null> {
  const { id, estado, divididoDeCicloId } = entrada.ciclo.instantanea();
  if (estado === 'cerrado' || estado === 'anulado') return new CicloNoAbierto();
  const enDivisionVigente = await referencias.estaEnDivisionVigente(id.valor);
  const causas = causasDeCostoSalido({ filas: entrada.filas, enDivisionVigente });
  return causas.length > 0 ? new SaldoInicialConCostoSalido(causas, divididoDeCicloId !== null) : null;
}

/** @throws CicloNoAbierto, SaldoInicialConCostoSalido */
export async function exigirCicloSinImpedimento(
  referencias: ReferenciasDeSaldoInicial,
  entrada: { ciclo: Ciclo; filas: FilasDelCiclo['filas'] },
): Promise<void> {
  const impedimento = await impedimentoDelCiclo(referencias, entrada);
  if (impedimento) throw impedimento;
}

/**
 * El saldo no puede bajar por debajo de lo marcado «ya está contado»: serían compras sacadas del gasto que ya no están en
 * el ciclo. Quitarlo es dejarlo en cero. Con el ciclo ya bloqueado.
 * @throws SaldoInicialConComprasYaContadas
 */
export async function exigirSaldoQueCubraLasMarcas(
  referencias: ReferenciasDeSaldoInicial,
  { cicloId, anteriorCentavos, nuevoCentavos }: { cicloId: string; anteriorCentavos: number; nuevoCentavos: number },
): Promise<void> {
  if (nuevoCentavos >= anteriorCentavos) return;
  const marcado = await referencias.marcadoComoYaContado(cicloId);
  if (marcado > nuevoCentavos) throw new SaldoInicialConComprasYaContadas(marcado);
}
