import '../../../../core/contratos/planilla.contratos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import { datosDelEvento, type EventoParaRegla, type PlanDeHecho, type ReglaDeHecho } from '../plan-de-hecho.js';
import { glosaDe } from './glosas.js';
import { lineaDelRolDeOrigen } from './planilla-origen-de-descuentos.js';

export const RECURSO_DE_DEUDAS_DE_PLANILLA = 'planilla.deudas';

/**
 * Una deuda por daños cargada al trabajador: Debe préstamos y deudas de empleados (con su auxiliar) / Haber recuperación de
 * daños, que sin enlace usa otros ingresos (§37.15, decisión 7).
 */
export class ReglaDeDeudaPorDanosRegistrada implements ReglaDeHecho {
  readonly nombres = ['planilla.deuda_registrada'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['planilla.deuda_registrada']>(evento);
    const deudor = { clase: 'deuda_con_el_patrono' as const, terceroId: datos.terceroId };
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: datos.fecha,
        glosa: glosaDe('Daños cargados a un trabajador'),
        origen: { modulo: RECURSO_DE_DEUDAS_DE_PLANILLA, documentoId: datos.descuentoId },
        lineas: [
          lineaDelRolDeOrigen(deudor, { debe: datos.montoCentavos }),
          {
            rol: 'recuperacion_de_danos',
            alternativa: { rol: 'otros_ingresos' },
            debe: 0,
            haber: datos.montoCentavos,
          },
        ],
      },
    };
  }
}

/** La deuda se registró por error: se reversan su alta y sus aumentos, sin tocar las partidas originales. */
export class ReglaDeDeudaPorDanosAnulada implements ReglaDeHecho {
  readonly nombres = ['planilla.deuda_anulada'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['planilla.deuda_anulada']>(evento);
    return {
      tipo: 'cancelacion',
      cancelacion: {
        fechaDelHecho: datos.fecha,
        origen: { modulo: RECURSO_DE_DEUDAS_DE_PLANILLA, documentoId: datos.descuentoId },
        cancelacion: { forma: 'reversar' },
        motivo: 'Deuda por daños registrada por error',
      },
    };
  }
}
