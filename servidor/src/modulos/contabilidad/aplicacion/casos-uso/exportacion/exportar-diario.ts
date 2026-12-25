import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ReporteDemasiadoGrande } from '../../../dominio/reportes/errores-de-reportes.js';
import { cuerpoDelDiario, lineasDe } from '../../exportacion/hojas-de-libros.js';
import type { FiltroDelDiario } from '../../puertos/puertos-de-reportes.js';
import { fechaCorta } from '../impresion/formato-de-impresion.js';
import { TOPE_DE_LINEAS_DEL_REPORTE } from '../reportes/dependencias-de-reportes.js';
import type { VerDiario } from '../reportes/ver-diario.js';
import type { ExportadorDeReportes } from './exportador-de-reportes.js';

/** El Diario de la pantalla llevado a Excel, con todo el rango y no solo la página visible. */
export class ExportarDiario {
  constructor(
    private readonly diario: VerDiario,
    private readonly exportador: ExportadorDeReportes,
  ) {}

  /** @throws RangoDeFechasInvalido, ReporteDemasiadoGrande */
  async ejecutar(operador: Operador, filtro: Omit<FiltroDelDiario, 'pagina' | 'tamano'>): Promise<Buffer> {
    const tope = TOPE_DE_LINEAS_DEL_REPORTE;
    const diario = await this.diario.ejecutar(operador, { ...filtro, pagina: 1, tamano: tope });
    if (diario.total > tope || lineasDe(diario) > tope) throw new ReporteDemasiadoGrande(tope);
    return this.exportador.escribir(operador, {
      reporte: 'Libro Diario',
      periodo: `Del ${fechaCorta(filtro.desde)} al ${fechaCorta(filtro.hasta)}`,
      cuerpo: cuerpoDelDiario(diario),
    });
  }
}
