import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { AVISO_DE_BALANCE_SIN_CUADRAR, cuerpoDelBalanceGeneral } from '../../exportacion/hojas-de-estados.js';
import type { FiltroDelBalanceGeneral, VerBalanceGeneral } from '../estados/ver-balance-general.js';
import { fechaCorta } from '../impresion/formato-de-impresion.js';
import type { ExportadorDeReportes } from './exportador-de-reportes.js';

export class ExportarBalanceGeneral {
  constructor(
    private readonly balance: VerBalanceGeneral,
    private readonly exportador: ExportadorDeReportes,
  ) {}

  /** El balance general de la pantalla, en Excel. */
  async ejecutar(operador: Operador, filtro: FiltroDelBalanceGeneral): Promise<Buffer> {
    const balance = await this.balance.ejecutar(operador, filtro);
    return this.exportador.escribir(operador, {
      reporte: 'Balance general',
      periodo: `Al ${fechaCorta(balance.corte)}`,
      cuerpo: cuerpoDelBalanceGeneral(balance),
      notas: [...(balance.cuadra ? [] : [AVISO_DE_BALANCE_SIN_CUADRAR]), ...balance.notas, balance.rotulo],
    });
  }
}
