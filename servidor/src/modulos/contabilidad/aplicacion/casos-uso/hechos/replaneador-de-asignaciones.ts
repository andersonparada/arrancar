import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ContextoDeReglas, OrigenDePartida } from '../../../dominio/hechos/plan-de-hecho.js';
import { CanceladorDePartidas, type CausaDeLaCancelacion } from './cancelador-de-partidas.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';
import { GeneradorDePartida } from './generador-de-partida.js';
import { ResolutorDelOrigen } from './resolutor-del-origen.js';

const EVENTO_DE_COSTO_ASIGNADO = 'cultivos.costo_asignado';

/**
 * Si la partida de una compra o de un movimiento se corrigió (quizá a otro ejercicio), los costos ya asignados a un ciclo
 * desde ese origen se vuelven a planear: se reversa su partida y se contabiliza otra con lo que ahora dice el origen.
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
      if (plan?.tipo !== 'partida') continue;
      const cancelacion = {
        fechaDelHecho: plan.partida.fechaDelHecho,
        origen: plan.partida.origen,
        cancelacion: { forma: 'reversar' } as const,
        motivo: 'El origen del costo asignado se corrigió: se vuelve a planear',
      };
      if ((await this.cancelador.cancelar(operador, { plan: cancelacion, causa })) === 0) continue;
      const partida = await this.resolutor.completar(plan.partida, { evento, contexto });
      await this.generador.generar(operador, { eventoId: causa.eventoId, plan: partida });
    }
  }
}
