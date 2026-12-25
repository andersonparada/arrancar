import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ReporteDemasiadoGrande } from '../../../dominio/reportes/errores-de-reportes.js';
import { cuerpoDelDiario, NOMBRE_DEL_TIPO } from '../../exportacion/hojas-de-libros.js';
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
    // Se cuentan antes de traerlas, para no cargar en memoria un rango que igual se va a rechazar.
    if ((await this.diario.contarLineas(operador, filtro)) > tope) throw new ReporteDemasiadoGrande(tope);
    const diario = await this.diario.ejecutar(operador, { ...filtro, pagina: 1, tamano: tope });
    return this.exportador.escribir(operador, {
      reporte: 'Libro Diario',
      periodo: `Del ${fechaCorta(filtro.desde)} al ${fechaCorta(filtro.hasta)}`,
      filtros: filtro.tipo ? [`Tipo: ${NOMBRE_DEL_TIPO[filtro.tipo]}`] : [],
      cuerpo: cuerpoDelDiario(diario),
    });
  }
}
