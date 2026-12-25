import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { cuerpoDelMayor } from '../../exportacion/hojas-de-libros.js';
import { fechaCorta } from '../impresion/formato-de-impresion.js';
import type { FiltroDelMayor, VerMayor } from '../reportes/ver-mayor.js';
import type { ExportadorDeReportes } from './exportador-de-reportes.js';

/** El Mayor llevado a Excel con todas las cuentas del filtro; el tope de líneas lo pone el propio reporte. */
export class ExportarMayor {
  constructor(
    private readonly mayor: VerMayor,
    private readonly exportador: ExportadorDeReportes,
  ) {}

  /** @throws RangoDeFechasInvalido, ReporteDemasiadoGrande */
  async ejecutar(operador: Operador, filtro: Omit<FiltroDelMayor, 'pagina' | 'tamano'>): Promise<Buffer> {
    const mayor = await this.mayor.ejecutar(operador, { ...filtro, pagina: 1, tamano: Number.MAX_SAFE_INTEGER });
    return this.exportador.escribir(operador, {
      reporte: 'Libro Mayor',
      periodo: `Del ${fechaCorta(filtro.desde)} al ${fechaCorta(filtro.hasta)}`,
      filtros: await this.filtrosDe(operador, filtro),
      cuerpo: cuerpoDelMayor(mayor),
      notas: ['Un saldo positivo es deudor y uno negativo, acreedor.'],
    });
  }

  /** La cuenta elegida o, sin ella, el rango de códigos: como lo dice el encabezado de la pantalla. */
  private async filtrosDe(operador: Operador, filtro: Omit<FiltroDelMayor, 'pagina' | 'tamano'>): Promise<string[]> {
    const { cuentaId, codigoDesde, codigoHasta } = filtro;
    if (cuentaId) {
      const cuenta = await this.mayor.cuentaElegida(operador, cuentaId);
      return cuenta ? [`Cuenta: ${cuenta.codigo} · ${cuenta.nombre}`] : [];
    }
    if (!codigoDesde && !codigoHasta) return [];
    return [`Cuentas ${codigoDesde || 'primera'} a ${codigoHasta || 'última'}`];
  }
}
