import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PartidaDto } from '../../dto/partida.dto.js';
import { cargarPartidaParaCambiar } from './contabilizador-de-partida.js';
import type { DependenciasDePartidas } from './dependencias-de-partidas.js';

/** Devuelve a su autor una partida por aprobar para que la corrija (`partidas.aprobar`). */
export class DevolverPartida {
  constructor(private readonly dependencias: DependenciasDePartidas) {}

  /** @throws RecursoNoEncontrado, EstadoDePartidaInvalido si no está por aprobar. */
  ejecutar(operador: Operador, partidaId: string): Promise<PartidaDto> {
    const { unidadDeTrabajo, partidas, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const partida = await cargarPartidaParaCambiar(this.dependencias, partidaId);
      partida.devolver();
      await partidas.guardar(partida);
      return consultas.obtener(partidaId);
    });
  }
}
