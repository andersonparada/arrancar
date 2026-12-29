import { partidaParaAuditoria } from '../../dto/partida-para-auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { ContabilidadSinIniciar } from '../../../dominio/errores.js';
import {
  FechaAnteriorAlInicio,
  FechaAnteriorALaOriginal,
  FechaFutura,
  PartidaYaReversada,
} from '../../../dominio/errores-de-partida.js';
import { Partida, type PartidaId } from '../../../dominio/partida.js';
import type { PartidaDto, PermisosDePartida } from '../../dto/partida.dto.js';
import {
  ContabilizadorDePartida,
  cargarPartidaParaCambiar,
  exigirQueNoSeaDeCierre,
} from './contabilizador-de-partida.js';
import { RECURSO_DE_PARTIDAS, type DependenciasDePartidas } from './dependencias-de-partidas.js';

/** Lo que se pide para reversar: por qué y, si no es hoy, con qué fecha. */
export interface PedidoDeReversa {
  motivo: string;
  fecha?: string | null;
  permisos: Pick<PermisosDePartida, 'enCuentasDeControl'>;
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
   * FechaAnteriorALaOriginal, PartidaInvalida si falta el motivo, PartidaAutomaticaNoSeCambiaAMano,
   * CuentaDeControlSinPermiso si mueve una cuenta de control sin el permiso, PeriodoContableCerrado, PeriodoDefinitivo.
   */
  ejecutar(operador: Operador, partidaId: string, pedido: PedidoDeReversa): Promise<PartidaDto> {
    const { unidadDeTrabajo, partidas, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await this.contabilizador.bloquear();
      const original = await cargarPartidaParaCambiar(this.dependencias, partidaId);
      exigirQueNoSeaDeCierre(original);
      await this.contabilizador.exigirPermisoParaCambiar(original, pedido.permisos);
      if (await partidas.tieneReversa(Identificador.desde(partidaId) as PartidaId)) throw new PartidaYaReversada();
      const fecha = await this.fechaDeLaReversa(operador, original.fecha, pedido);
      const anterior = partidaParaAuditoria(await consultas.obtener(partidaId));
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

  private async fechaDeLaReversa(operador: Operador, fechaOriginal: string, pedido: PedidoDeReversa): Promise<string> {
    const hoy = await this.dependencias.reloj.hoy(operador);
    const fecha = pedido.fecha ?? hoy;
    if (fecha > hoy) throw new FechaFutura();
    if (fecha < fechaOriginal) throw new FechaAnteriorALaOriginal(fechaOriginal);
    await this.exigirDesdeElInicio(fecha);
    return fecha;
  }

  private async exigirDesdeElInicio(fecha: string): Promise<void> {
    const inicio = await this.dependencias.inicios.obtener('compartido');
    if (!inicio) throw new ContabilidadSinIniciar();
    if (fecha < inicio.fecha) throw new FechaAnteriorAlInicio(inicio.fecha);
  }
}
