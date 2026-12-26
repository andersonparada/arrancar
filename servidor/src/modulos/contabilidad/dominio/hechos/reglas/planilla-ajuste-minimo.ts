import '../../../../core/contratos/planilla.contratos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import { datosDelEvento, type EventoParaRegla, type PlanDeHecho, type ReglaDeHecho } from '../plan-de-hecho.js';
import { glosaDe } from './glosas.js';
import { ROL_DEL_GASTO } from './planilla-lineas.js';

export const RECURSO_DE_AJUSTES_MINIMOS = 'planilla.ajustes-minimos';

type Ajuste = EventosDominio['planilla.ajuste_minimo_registrado'];

const CONCEPTO = 'Ajuste a la cuota mínima del IGSS (patrono)';

/**
 * El ajuste a la cuota mínima que dice el portal del IGSS (Acuerdo 1520): gasto o costo del patrono donde fue el salario,
 * contra las cuotas por pagar. No se descuenta al trabajador ni es pérdida no deducible.
 */
export class ReglaDeAjusteMinimoRegistrado implements ReglaDeHecho {
  readonly nombres = ['planilla.ajuste_minimo_registrado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<Ajuste>(evento);
    const total = datos.partes.reduce((suma, { montoCentavos }) => suma + montoCentavos, 0);
    if (total <= 0) return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: datos.fecha,
        glosa: glosaDe(`${CONCEPTO} de ${datos.mes.slice(0, 7)}`),
        origen: { modulo: RECURSO_DE_AJUSTES_MINIMOS, documentoId: datos.declaracionId },
        lineas: [
          ...datos.partes.map(({ destino, localidadId, montoCentavos }) => ({
            rol: ROL_DEL_GASTO[destino],
            localidadId,
            debe: montoCentavos,
            haber: 0,
          })),
          { rol: 'cuotas_de_seguridad_social_por_pagar', llave: 'ajuste_minimo', debe: 0, haber: total },
        ],
      },
    };
  }
}

/**
 * Anular la declaración reversa el ajuste con la fecha del propio ajuste, para que el gasto salga del mes que lo tiene; con
 * ese mes cerrado, la reversa cae en el primer día abierto. La fecha de la anulación es la del pago en Bancos, no esta.
 */
export class ReglaDeAjusteMinimoAnulado implements ReglaDeHecho {
  readonly nombres = ['planilla.ajuste_minimo_anulado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['planilla.ajuste_minimo_anulado']>(evento);
    return {
      tipo: 'cancelacion',
      cancelacion: {
        fechaDelHecho: datos.fecha,
        origen: { modulo: RECURSO_DE_AJUSTES_MINIMOS, documentoId: datos.declaracionId },
        cancelacion: { forma: 'reversar' },
        motivo: `${CONCEPTO} de ${datos.mes.slice(0, 7)} anulado`,
      },
    };
  }
}
