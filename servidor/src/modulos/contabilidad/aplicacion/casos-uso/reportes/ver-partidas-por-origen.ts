import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { exigirRangoValido } from '../../../dominio/reportes/errores-de-reportes.js';
import type { PartidasPorOrigenDto } from '../../dto/reporte.dto.js';
import type { FiltroDePartidasPorOrigen } from '../../puertos/puertos-de-reportes.js';
import type { DependenciasDeReportes } from './dependencias-de-reportes.js';

/** «Partidas por origen»: qué partida hizo cada documento de cada módulo (`reportes.ver`). */
export class VerPartidasPorOrigen {
  constructor(private readonly dependencias: Pick<DependenciasDeReportes, 'unidadDeTrabajo' | 'origenes'>) {}

  async ejecutar(operador: Operador, filtro: FiltroDePartidasPorOrigen): Promise<PartidasPorOrigenDto> {
    if (filtro.desde && filtro.hasta) exigirRangoValido(filtro.desde, filtro.hasta);
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.dependencias.origenes.listar(filtro));
  }
}
