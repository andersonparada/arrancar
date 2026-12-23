import '../../../../core/contratos/planilla.contratos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import { CondonacionDeAnticipoPendiente } from '../errores-de-hechos.js';
import { datosDelEvento, type EventoParaRegla, type PlanDeHecho, type ReglaDeHecho } from '../plan-de-hecho.js';

/**
 * Condonar un anticipo o una deuda con el patrono: la única fuente de toda condonación (A1). Con
 * `ingreso_afecto_en_planilla` no hay partida aquí: sale de la planilla aprobada que lleva el ingreso afecto y su par (Debe
 * gasto o costo y aportes patronales / Haber el rol de origen y las cuotas e ISR por pagar). Con `solo_avisar` queda un
 * pendiente visible hasta que el contador decida; no mueve la cuenta por cobrar.
 * @throws CondonacionDeAnticipoPendiente
 */
export class ReglaDeCondonacionDePlanillaRegistrada implements ReglaDeHecho {
  readonly nombres = ['planilla.condonacion_registrada'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['planilla.condonacion_registrada']>(evento);
    if (datos.tratamiento === 'ingreso_afecto_en_planilla') return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
    const porDanos = datos.subtipo === 'danos';
    throw new CondonacionDeAnticipoPendiente({ terceroId: datos.terceroId, fecha: datos.fecha, porDanos });
  }
}

/**
 * Anular una condonación que esperaba al contador: no hay partida que deshacer, así que se resuelven como `sin_partida`
 * el pendiente que dejó el alta y este hecho.
 */
export class ReglaDeCondonacionDePlanillaAnulada implements ReglaDeHecho {
  readonly nombres = ['planilla.condonacion_anulada'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['planilla.condonacion_anulada']>(evento);
    const resuelve = {
      nombre: 'planilla.condonacion_registrada',
      llave: 'condonacionId',
      valor: datos.condonacionId,
      nota: `Condonación anulada el ${datos.fecha.split('-').reverse().join('/')}`,
    };
    return { tipo: 'sin_partida', fechaDelHecho: datos.fecha, resuelve };
  }
}
