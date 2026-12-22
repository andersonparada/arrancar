import type { CostoDependiente } from '../../../dominio/hechos/costo-dependiente.js';
import { OrigenConCostoAsignado } from '../../../dominio/hechos/errores-de-hechos.js';
import type { CancelacionPlanificada, EventoParaRegla } from '../../../dominio/hechos/plan-de-hecho.js';
import type { EventoConEstado, EventosPorProcesar } from '../../puertos/puertos-de-hechos.js';

/** El evento que cancela y si se está reprocesando. */
interface Cancelando {
  evento: EventoParaRegla;
  reproceso: boolean;
}

const datoDe = (evento: EventoParaRegla, llave: string): string =>
  String((evento.datos as Record<string, unknown>)[llave]);

/**
 * La segunda defensa del origen contable (CT-ORI): la base ya impide anular un documento con costo asignado; si aun así
 * llega su cancelación, no se deshace a medias y el hecho queda con error.
 */
export class DefensaDelOrigen {
  constructor(private readonly pendientes: EventosPorProcesar) {}

  /** @throws OrigenConCostoAsignado si de lo que se cancela depende un costo todavía vigente. */
  async exigirSinCosto(plan: CancelacionPlanificada, cancelando: Cancelando): Promise<void> {
    const costo = plan.costoDependiente;
    if (!costo || (costo.soloEnReproceso && !cancelando.reproceso)) return;
    for (const { evento } of await this.altasAnteriores(plan, costo, cancelando.evento)) {
      if (!(await this.tieneBaja(costo, evento))) throw new OrigenConCostoAsignado(cancelando.evento.nombre);
    }
  }

  /** Solo cuentan las altas anteriores a la cancelación: las de después son de lo que se volvió a registrar. */
  private async altasAnteriores(
    plan: CancelacionPlanificada,
    { alta, porDato }: CostoDependiente,
    cancelacion: EventoParaRegla,
  ): Promise<EventoConEstado[]> {
    const altas = porDato
      ? await this.pendientes.conDato([alta], porDato)
      : await this.pendientes.deDocumento([alta], plan.origen.documentoId);
    const { numero } = cancelacion;
    if (numero === undefined) return altas;
    return altas.filter(({ evento }) => (evento.numero ?? 0) < numero);
  }

  private async tieneBaja({ baja, llave }: CostoDependiente, alta: EventoParaRegla): Promise<boolean> {
    const bajas = await this.pendientes.conDato([baja], { llave, valor: datoDe(alta, llave) });
    return bajas.length > 0;
  }
}
