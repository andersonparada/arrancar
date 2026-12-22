import { ErrorEsperado } from '../../../../core/compartido/dominio/errores.js';
import { partidasDelPlan } from '../../../dominio/hechos/plan-de-hecho.js';
import type {
  ContextoDeReglas,
  EventoParaRegla,
  OrigenDePartida,
  PlanDeHecho,
} from '../../../dominio/hechos/plan-de-hecho.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';

/**
 * Dice si el documento de origen ya se anuló o eliminó: su anulación está en el registro, en cualquier estado de su
 * hecho. Con eso una partida accesoria no queda huérfana; no mira si al documento le falta su partida.
 */
export class BuscadorDeAnulacion {
  constructor(private readonly dependencias: Pick<DependenciasDeHechos, 'pendientes' | 'catalogo'>) {}

  /** Si el plan solo tiene partidas accesorias y todas son de documentos anulados: no queda nada que asentar. */
  async sobra(plan: PlanDeHecho, contexto: ContextoDeReglas): Promise<boolean> {
    const partidas = partidasDelPlan(plan);
    if (partidas.length === 0 || !partidas.every((partida) => partida.accesoria)) return false;
    for (const { origen } of partidas) {
      if (!(await this.estaAnulado(origen, contexto))) return false;
    }
    return true;
  }

  private async estaAnulado(origen: OrigenDePartida, contexto: ContextoDeReglas): Promise<boolean> {
    const { pendientes, catalogo } = this.dependencias;
    const registros = await pendientes.deDocumento(catalogo.nombres, origen.documentoId);
    return registros.some(({ evento }) => this.anula(origen, { evento, contexto }));
  }

  private anula(origen: OrigenDePartida, datos: { evento: EventoParaRegla; contexto: ContextoDeReglas }): boolean {
    const { evento, contexto } = datos;
    try {
      const plan = this.dependencias.catalogo.de(evento.nombre)?.planear(evento, contexto);
      if (plan?.tipo !== 'cancelacion') return false;
      const anulado = plan.cancelacion.origen;
      return anulado.modulo === origen.modulo && anulado.documentoId === origen.documentoId;
    } catch (error) {
      if (error instanceof ErrorEsperado) return false;
      throw error;
    }
  }
}
