import '../../../../core/contratos/activos-fijos.contratos.js';
import '../../../../core/contratos/activos-fijos-divisiones.contratos.js';
import { datosDelEvento, type EventoParaRegla, type PlanDeHecho, type ReglaDeHecho } from '../plan-de-hecho.js';

/**
 * Lo que cambia en Activos fijos sin mover una cuenta: la base fiscal (solo cambia el libro fiscal), los traslados (cambia
 * la ubicación, y la depreciación de los meses siguientes ya lleva la nueva) y las divisiones (el activo nuevo conserva la
 * clase y la cuenta). El hecho queda como «sin partida» para que se vea que se revisó.
 */
export class ReglaDeActivosFijosSinPartida implements ReglaDeHecho {
  readonly nombres = [
    'activos-fijos.base_fiscal_cambiada',
    'activos-fijos.activo_trasladado',
    'activos-fijos.traslado_anulado',
    'activos-fijos.activo_dividido',
    'activos-fijos.division_anulada',
  ] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    return { tipo: 'sin_partida', fechaDelHecho: datosDelEvento<{ fecha: string }>(evento).fecha };
  }
}
