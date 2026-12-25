import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { exigirRangoValido } from '../../../dominio/reportes/errores-de-reportes.js';
import type { DiarioDto } from '../../dto/reporte.dto.js';
import type { FiltroDelDiario, RangoDelDiario } from '../../puertos/puertos-de-reportes.js';
import type { DependenciasDeReportes } from './dependencias-de-reportes.js';

/**
 * El Libro Diario: por fecha, con las aperturas primero y luego el número (V-1); cada partida con su número y, si su
 * mes ya se cerró, su número de Diario (P-3 b). Las anuladas salen marcadas y no suman (`reportes.ver`).
 */
export class VerDiario {
  constructor(private readonly dependencias: Pick<DependenciasDeReportes, 'unidadDeTrabajo' | 'diario'>) {}

  async ejecutar(operador: Operador, filtro: FiltroDelDiario): Promise<DiarioDto> {
    exigirRangoValido(filtro.desde, filtro.hasta);
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.dependencias.diario.listar(filtro));
  }

  /** Las líneas de todo el rango, para saber antes de traerlas si caben en una exportación. */
  async contarLineas(operador: Operador, filtro: RangoDelDiario): Promise<number> {
    exigirRangoValido(filtro.desde, filtro.hasta);
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.dependencias.diario.contarLineas(filtro));
  }
}
