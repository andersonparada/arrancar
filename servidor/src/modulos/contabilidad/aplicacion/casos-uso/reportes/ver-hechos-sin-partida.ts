import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { exigirRangoValido } from '../../../dominio/reportes/errores-de-reportes.js';
import type { HechosSinPartidaDto } from '../../dto/reporte.dto.js';
import type { FiltroDeHechosSinPartida } from '../../puertos/puertos-de-reportes.js';
import type { DependenciasDeReportes } from './dependencias-de-reportes.js';

/**
 * «Hechos sin partida»: los hechos con error o pendientes y los eventos contables del registro que aún no llegaron a
 * hecho. Es lo que el reproceso debe resolver antes de cerrar un mes (`reportes.ver`).
 */
export class VerHechosSinPartida {
  constructor(
    private readonly dependencias: Pick<
      DependenciasDeReportes,
      'unidadDeTrabajo' | 'hechosSinPartida' | 'nombresDeEventos'
    >,
  ) {}

  async ejecutar(operador: Operador, filtro: FiltroDeHechosSinPartida): Promise<HechosSinPartidaDto> {
    if (filtro.desde && filtro.hasta) exigirRangoValido(filtro.desde, filtro.hasta);
    const { unidadDeTrabajo, hechosSinPartida, nombresDeEventos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => hechosSinPartida.listar(filtro, nombresDeEventos));
  }
}
