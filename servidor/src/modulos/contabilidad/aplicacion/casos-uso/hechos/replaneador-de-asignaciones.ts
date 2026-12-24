import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type {
  ContextoDeReglas,
  EventoParaRegla,
  OrigenDePartida,
  PartidaPlanificada,
} from '../../../dominio/hechos/plan-de-hecho.js';
import { planDesdeElInicio } from '../../../dominio/hechos/plan-de-hecho.js';
import { CanceladorDePartidas, type CausaDeLaCancelacion } from './cancelador-de-partidas.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';
import { GeneradorDePartida } from './generador-de-partida.js';
import { ResolutorDelOrigen } from './resolutor-del-origen.js';

const EVENTO_DE_COSTO_ASIGNADO = 'cultivos.costo_asignado';

/** El evento de la asignación, con lo que su regla planea hoy. */
interface Replaneo {
  evento: EventoParaRegla;
  plan: PartidaPlanificada;
  causa: CausaDeLaCancelacion;
  contexto: ContextoDeReglas;
}

/**
 * Si la partida de una compra o de un movimiento se corrigió (quizá a otro ejercicio), los costos ya asignados a un ciclo
 * desde ese origen se vuelven a planear: se reversa su partida y se contabiliza otra con lo que ahora dice el origen, con
 * la misma regla del inicio de la contabilidad que un hecho nuevo (ninguna partida automática queda antes del inicio). Si
 * ya no le toca partida, solo se reversa y el hecho de la asignación queda `anterior_al_inicio`.
 */
export class ReplaneadorDeAsignaciones {
  private readonly cancelador: CanceladorDePartidas;
  private readonly generador: GeneradorDePartida;
  private readonly resolutor: ResolutorDelOrigen;

  constructor(private readonly dependencias: DependenciasDeHechos) {
    this.cancelador = new CanceladorDePartidas(dependencias);
    this.generador = new GeneradorDePartida(dependencias);
    this.resolutor = new ResolutorDelOrigen(dependencias);
  }

  async replanear(
    operador: Operador,
    datos: { origen: OrigenDePartida; causa: CausaDeLaCancelacion; contexto: ContextoDeReglas },
  ): Promise<void> {
    const { origen, causa, contexto } = datos;
    const regla = this.dependencias.catalogo.de(EVENTO_DE_COSTO_ASIGNADO);
    const registros = await this.dependencias.pendientes.deDocumento([EVENTO_DE_COSTO_ASIGNADO], origen.documentoId);
    for (const { evento, estado } of registros) {
      const plan = estado === 'contabilizado' ? regla?.planear(evento, contexto) : null;
      if (plan?.tipo === 'partida') await this.replanearUna(operador, { evento, plan: plan.partida, causa, contexto });
    }
  }

  private async replanearUna(operador: Operador, datos: Replaneo): Promise<void> {
    const { evento, causa, contexto } = datos;
    const ajustado = planDesdeElInicio({ tipo: 'partida', partida: datos.plan }, contexto, evento);
    const nueva = ajustado?.tipo === 'partida' ? ajustado.partida : null;
    const cancelacion = {
      fechaDelHecho: nueva?.fechaDelHecho ?? contexto.fechaDeInicio,
      origen: datos.plan.origen,
      cancelacion: { forma: 'reversar' } as const,
      motivo: 'El origen del costo asignado se corrigió: se vuelve a planear',
    };
    if ((await this.cancelador.cancelar(operador, { plan: cancelacion, causa })).length === 0) return;
    if (!nueva) return this.dejarAnteriorAlInicio(evento, datos.plan.fechaDelHecho);
    const partida = await this.resolutor.completar(nueva, { evento, contexto });
    await this.generador.generar(operador, { eventoId: causa.eventoId, planes: [partida] });
  }

  private dejarAnteriorAlInicio(evento: EventoParaRegla, fechaDelHecho: string): Promise<void> {
    const { id: eventoId, nombre } = evento;
    return this.dependencias.hechos.resolver({ eventoId, nombre, fechaDelHecho, estado: 'anterior_al_inicio' });
  }
}
