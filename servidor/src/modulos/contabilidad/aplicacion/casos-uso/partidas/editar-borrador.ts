import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PartidaDto } from '../../dto/partida.dto.js';
import { cargarPartidaParaCambiar, exigirQueNoSeaDeCierre } from './contabilizador-de-partida.js';
import type { PedidoDePartida } from './crear-partida.js';
import type { DependenciasDePartidas } from './dependencias-de-partidas.js';
import { PreparadorDePartida } from './preparador-de-partida.js';

/** Cambia el borrador de una partida (`partidas.crear`): se reescriben sus datos y sus líneas. */
export class EditarBorrador {
  private readonly preparador: PreparadorDePartida;

  constructor(private readonly dependencias: DependenciasDePartidas) {
    this.preparador = new PreparadorDePartida(dependencias);
  }

  /**
   * @throws RecursoNoEncontrado, EstadoDePartidaInvalido si ya no es borrador, y lo mismo que `CrearPartida`.
   */
  ejecutar(operador: Operador, partidaId: string, { solicitud, permisos }: PedidoDePartida): Promise<PartidaDto> {
    const { unidadDeTrabajo, partidas, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const partida = await cargarPartidaParaCambiar(this.dependencias, partidaId);
      exigirQueNoSeaDeCierre(partida);
      partida.exigirBorrador('editar');
      const { datos, contexto } = await this.preparador.preparar(operador, solicitud, permisos);
      partida.editarBorrador(datos, contexto);
      await this.preparador.exigirPeriodoAbierto(datos.fecha, datos.periodo13);
      await partidas.guardar(partida);
      await partidas.reemplazarLineas(partida);
      return consultas.obtener(partidaId);
    });
  }
}
