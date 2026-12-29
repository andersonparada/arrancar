import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { AVISO_DE_BALANCE_DE_SALDOS_SIN_CUADRAR, cuerpoDelBalance } from '../../exportacion/hojas-de-libros.js';
import { fechaCorta } from '../impresion/formato-de-impresion.js';
import type { BalanceDeComprobacionDto } from '../../dto/reporte.dto.js';
import type { FiltroDelBalance, VerBalanceDeComprobacion } from '../reportes/ver-balance-de-comprobacion.js';
import type { ExportadorDeReportes } from './exportador-de-reportes.js';

/** El encabezado dice de qué lado del cierre son las cifras, solo si el año está cerrado. */
function momento({ hasta, ejercicioCerrado, antesDelCierre }: BalanceDeComprobacionDto): string[] {
  if (!ejercicioCerrado) return [];
  return [`${antesDelCierre ? 'Antes' : 'Después'} del cierre del ejercicio ${hasta.slice(0, 4)}`];
}

export class ExportarBalanceDeComprobacion {
  constructor(
    private readonly balance: VerBalanceDeComprobacion,
    private readonly exportador: ExportadorDeReportes,
  ) {}

  /** El balance de saldos de la pantalla, en Excel. */
  async ejecutar(operador: Operador, filtro: FiltroDelBalance): Promise<Buffer> {
    const balance = await this.balance.ejecutar(operador, filtro);
    return this.exportador.escribir(operador, {
      reporte: 'Balance de comprobación (saldos)',
      periodo: `Del ${fechaCorta(balance.desde)} al ${fechaCorta(balance.hasta)}`,
      filtros: [...(filtro.nivel ? [`Hasta el nivel ${filtro.nivel}`] : []), ...momento(balance)],
      cuerpo: cuerpoDelBalance(balance),
      notas: balance.cuadra ? [] : [AVISO_DE_BALANCE_DE_SALDOS_SIN_CUADRAR],
    });
  }
}
