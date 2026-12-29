import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PartidaDto } from '../../dto/partida.dto.js';
import { cargarPartidaParaCambiar, exigirQueNoSeaDeCierre } from './contabilizador-de-partida.js';
import type { DependenciasDePartidas } from './dependencias-de-partidas.js';

/** Envía un borrador a aprobar (`partidas.crear`): ya debe cuadrar; deja de poder editarse. */
export class EnviarAAprobar {
  constructor(private readonly dependencias: DependenciasDePartidas) {}

  /** @throws RecursoNoEncontrado, EstadoDePartidaInvalido, PartidaDescuadrada */
  ejecutar(operador: Operador, partidaId: string): Promise<PartidaDto> {
    const { unidadDeTrabajo, partidas, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const partida = await cargarPartidaParaCambiar(this.dependencias, partidaId);
      exigirQueNoSeaDeCierre(partida);
      partida.enviarAAprobar(operador.usuarioId);
      await partidas.guardar(partida);
      return consultas.obtener(partidaId);
    });
  }
}
