import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { FechaAnteriorALaOriginal, FechaFutura, PartidaYaReversada } from '../../../dominio/errores-de-partida.js';
import { Partida, type PartidaId } from '../../../dominio/partida.js';
import type { PartidaDto } from '../../dto/partida.dto.js';
import { ContabilizadorDePartida, cargarPartidaParaCambiar } from './contabilizador-de-partida.js';
import { RECURSO_DE_PARTIDAS, type DependenciasDePartidas } from './dependencias-de-partidas.js';

/** Lo que se pide para reversar: por qué y, si no es hoy, con qué fecha. */
export interface PedidoDeReversa {
  motivo: string;
  fecha?: string | null;
}

/**
 * Reversa una partida contabilizada (`partidas.reversar`): crea otra, contabilizada, con las líneas inversas, en un
 * período abierto (la fecha pedida u hoy) y con la glosa «Reversa de la partida N: motivo». Una partida se reversa una
 * sola vez; la original sigue contabilizada y la auditoría deja el motivo.
 */
export class ReversarPartida {
  private readonly contabilizador: ContabilizadorDePartida;

  constructor(private readonly dependencias: DependenciasDePartidas) {
    this.contabilizador = new ContabilizadorDePartida(dependencias);
  }

  /**
   * @returns la partida de la reversa.
   * @throws RecursoNoEncontrado, EstadoDePartidaInvalido si no está contabilizada, PartidaYaReversada, FechaFutura,
   * FechaAnteriorALaOriginal, PartidaInvalida si falta el motivo, PeriodoContableCerrado, PeriodoDefinitivo.
   */
  ejecutar(operador: Operador, partidaId: string, pedido: PedidoDeReversa): Promise<PartidaDto> {
    const { unidadDeTrabajo, partidas, consultas, auditoria, reloj } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const original = await cargarPartidaParaCambiar(this.dependencias, partidaId);
      if (await partidas.tieneReversa(Identificador.desde(partidaId) as PartidaId)) throw new PartidaYaReversada();
      const hoy = await reloj.hoy(operador);
      const fecha = pedido.fecha ?? hoy;
      if (fecha > hoy) throw new FechaFutura();
      if (fecha < original.fecha) throw new FechaAnteriorALaOriginal(original.fecha);
      const anterior = await consultas.obtener(partidaId);
      const reversa = Partida.reversaDe(original, { fecha, motivo: pedido.motivo });
      await this.contabilizador.revisar(reversa);
      await partidas.agregar(reversa);
      await this.contabilizador.hacerEfectiva(reversa);
      const motivo = pedido.motivo.trim();
      await auditoria.registrar({
        recurso: RECURSO_DE_PARTIDAS,
        registroId: partidaId,
        accion: 'anular',
        anterior,
        motivo,
      });
      return consultas.obtener(reversa.id.valor);
    });
  }
}
