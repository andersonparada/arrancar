import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { FiltroDePartidas, PaginaDePartidasDto, PartidaDto } from '../../dto/partida.dto.js';
import type { DependenciasDePartidas } from './dependencias-de-partidas.js';

/** Las partidas de la empresa con sus filtros, de la más reciente a la más antigua (`partidas.ver`). */
export class ListarPartidas {
  constructor(private readonly dependencias: Pick<DependenciasDePartidas, 'unidadDeTrabajo' | 'consultas'>) {}

  ejecutar(operador: Operador, filtro: FiltroDePartidas): Promise<PaginaDePartidasDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.listar(filtro));
  }
}

/** Una partida con sus líneas (`partidas.ver`). */
export class ObtenerPartida {
  constructor(private readonly dependencias: Pick<DependenciasDePartidas, 'unidadDeTrabajo' | 'consultas'>) {}

  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  ejecutar(operador: Operador, partidaId: string): Promise<PartidaDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.obtener(partidaId));
  }
}
