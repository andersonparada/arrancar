import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { cuerpoDelEstadoDeResultados } from '../../exportacion/hojas-de-estados.js';
import type { FiltroDelEstadoDeResultados, VerEstadoDeResultados } from '../estados/ver-estado-de-resultados.js';
import { fechaCorta } from '../impresion/formato-de-impresion.js';
import type { ExportadorDeReportes } from './exportador-de-reportes.js';

export class ExportarEstadoDeResultados {
  constructor(
    private readonly resultados: VerEstadoDeResultados,
    private readonly exportador: ExportadorDeReportes,
  ) {}

  /** El estado de resultados de la pantalla, en Excel. */
  async ejecutar(operador: Operador, filtro: FiltroDelEstadoDeResultados): Promise<Buffer> {
    const estado = await this.resultados.ejecutar(operador, filtro);
    return this.exportador.escribir(operador, {
      reporte: 'Estado de resultados',
      periodo: `Del ${fechaCorta(estado.desde)} al ${fechaCorta(estado.hasta)}`,
      cuerpo: cuerpoDelEstadoDeResultados(estado),
      notas: [...estado.notas, estado.rotulo],
    });
  }
}
