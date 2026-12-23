import { ErrorEsperado } from '../../../../core/compartido/dominio/errores.js';
import { mismoOrigen, partidasDelPlan } from '../../../dominio/hechos/plan-de-hecho.js';
import type {
  ContextoDeReglas,
  EventoParaRegla,
  OrigenDePartida,
  PartidaPlanificada,
  PlanDeHecho,
} from '../../../dominio/hechos/plan-de-hecho.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';

/**
 * Quita del plan las partidas accesorias de documentos ya anulados o eliminados (su anulación está en el registro, en
 * cualquier estado de su hecho): así no quedan huérfanas. No mira si al documento le falta su partida.
 */
export class BuscadorDeAnulacion {
  constructor(private readonly dependencias: Pick<DependenciasDeHechos, 'pendientes' | 'catalogo'>) {}

  /** @returns el plan sin ellas, o `null` si no queda ninguna partida que asentar. */
  async sinAnulados(plan: PlanDeHecho, contexto: ContextoDeReglas): Promise<PlanDeHecho | null> {
    const accesorias = partidasDelPlan(plan).filter((partida) => partida.accesoria);
    if (accesorias.length === 0) return plan;
    const anulados = await this.anulados(accesorias, contexto);
    const sigue = (partida: PartidaPlanificada) =>
      !partida.accesoria || !anulados.some((anulado) => mismoOrigen(anulado, partida.origen));
    if (plan.tipo !== 'partidas' && plan.tipo !== 'en_espera') {
      return partidasDelPlan(plan).every((partida) => !sigue(partida)) ? null : plan;
    }
    const partidas = plan.partidas.filter(sigue);
    return partidas.length > 0 ? { ...plan, partidas } : null;
  }

  /** Los orígenes anulados, con una sola consulta para todos. */
  private async anulados(
    partidas: readonly PartidaPlanificada[],
    contexto: ContextoDeReglas,
  ): Promise<OrigenDePartida[]> {
    const { pendientes, catalogo } = this.dependencias;
    const ids = partidas.map(({ origen }) => origen.documentoId);
    const registros = await pendientes.deDocumentos(catalogo.nombres, ids);
    return registros.flatMap(({ evento }) => this.anulado(evento, contexto) ?? []);
  }

  private anulado(evento: EventoParaRegla, contexto: ContextoDeReglas): OrigenDePartida | null {
    try {
      const plan = this.dependencias.catalogo.de(evento.nombre)?.planear(evento, contexto);
      return plan?.tipo === 'cancelacion' ? plan.cancelacion.origen : null;
    } catch (error) {
      if (error instanceof ErrorEsperado) return null;
      throw error;
    }
  }
}
