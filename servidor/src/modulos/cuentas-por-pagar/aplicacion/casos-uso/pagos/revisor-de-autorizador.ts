import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { etiquetaDe } from '../../../dominio/documento-por-pagar.js';
import { AutorizadorNoPaga } from '../../errores-de-autorizador.js';
import type { PagoPorEvaluar, PagosEnBancos } from '../../puertos/puertos-de-pagos.js';
import type { LineaRevisada } from './dependencias-de-pagos.js';

/**
 * La regla «quien autorizó no paga» (diseño de aprobaciones §3.8): si el pago pasaría por la aprobación de Bancos, quien lo
 * registra no puede ser quien autorizó alguno de sus cargos. Solo pregunta a Bancos si hace falta, es decir, si quien paga
 * autorizó algún cargo.
 */
export class RevisorDeAutorizador {
  constructor(private readonly bancos: Pick<PagosEnBancos, 'evaluarAprobacion'>) {}

  /** @throws AutorizadorNoPaga */
  async exigir(
    operador: Operador,
    { lineas, pago }: { lineas: readonly LineaRevisada[]; pago: PagoPorEvaluar },
  ): Promise<void> {
    const propio = lineas.find(({ fila }) => fila.documento.autorizadoPor === operador.usuarioId);
    if (!propio) return;
    const { aplica } = await this.bancos.evaluarAprobacion(operador, pago);
    if (aplica) throw new AutorizadorNoPaga(etiquetaDe(propio.fila.documento));
  }
}
