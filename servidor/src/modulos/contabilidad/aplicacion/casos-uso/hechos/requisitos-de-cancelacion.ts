import { AltaPorContabilizar } from '../../../dominio/hechos/errores-de-hechos.js';
import type {
  CancelacionPlanificada,
  ContextoDeReglas,
  EventoParaRegla,
  OrigenDePartida,
} from '../../../dominio/hechos/plan-de-hecho.js';
import { BuscadorDeAltaPendiente } from './buscador-de-alta-pendiente.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';

interface PorCancelar {
  evento: EventoParaRegla;
  contexto: ContextoDeReglas;
  /** Con él, la cancelación viene de una corrección: su alta es el propio evento. */
  origenCorregido: OrigenDePartida | null;
}

/** Lo que ya debe estar contabilizado o resuelto antes de deshacer un documento. */
export class RequisitosDeCancelacion {
  private readonly altaPendiente: BuscadorDeAltaPendiente;

  constructor(private readonly dependencias: DependenciasDeHechos) {
    this.altaPendiente = new BuscadorDeAltaPendiente(dependencias);
  }

  /** @throws AltaPorContabilizar si algo de lo que depende todavía espera. */
  async exigir(cancelacion: CancelacionPlanificada, datos: PorCancelar): Promise<void> {
    if (!datos.origenCorregido) await this.exigirAltasContabilizadas(cancelacion, datos);
    await this.exigirResueltoLoQueRequiere(cancelacion, datos.evento.nombre);
  }

  /**
   * Una anulación no deshace a medias: si el alta de su origen aún no se contabiliza, espera aunque ya haya otras
   * partidas de ese documento (un cambio de marca).
   */
  private async exigirAltasContabilizadas(
    { origen }: CancelacionPlanificada,
    { evento, contexto }: PorCancelar,
  ): Promise<void> {
    if (await this.altaPendiente.existeAntesDe(origen, contexto, evento.id))
      throw new AltaPorContabilizar(evento.nombre);
  }

  private async exigirResueltoLoQueRequiere({ requiereAntes }: CancelacionPlanificada, nombre: string): Promise<void> {
    if (!requiereAntes) return;
    const eventos = await this.dependencias.pendientes.conDato([requiereAntes.evento], requiereAntes);
    const resueltos = ['contabilizado', 'sin_partida', 'anterior_al_inicio'];
    if (!eventos.some(({ estado }) => estado !== null && resueltos.includes(estado)))
      throw new AltaPorContabilizar(nombre);
  }
}
