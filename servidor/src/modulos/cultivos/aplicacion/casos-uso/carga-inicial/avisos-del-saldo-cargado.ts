import { avisosDeSaldoInicial } from '../../../dominio/avisos-de-saldo-inicial.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import type { AvisosDelSaldoInicialDto } from '../../dto/saldo-inicial.dto.js';
import type { ReferenciasDeSaldoInicial } from '../../puertos/carga-inicial.js';

/** Las compras anteriores ya cargadas y los avisos de un saldo que se acaba de cargar o corregir. */
export async function avisosDelSaldoCargado(
  referencias: ReferenciasDeSaldoInicial,
  entrada: { ciclo: Ciclo; fechaDeCorte: string; fechaDeInicio: string },
): Promise<AvisosDelSaldoInicialDto> {
  const { ciclo, fechaDeCorte, fechaDeInicio } = entrada;
  const { id, localidadId } = ciclo.instantanea();
  const comprasAnteriores = await referencias.comprasAnteriores({
    cicloId: id.valor,
    localidadId,
    antesDe: fechaDeInicio,
  });
  const cosechasSinCosto = await referencias.cosechasSinCosto(id.valor);
  const avisos = avisosDeSaldoInicial({ compras: comprasAnteriores, fechaDeInicio, fechaDeCorte, cosechasSinCosto });
  return { avisos, comprasAnteriores };
}
