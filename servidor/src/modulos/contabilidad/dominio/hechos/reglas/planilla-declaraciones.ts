import '../../../../core/contratos/planilla.contratos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import { HechoIncompleto } from '../errores-de-hechos.js';
import {
  datosDelEvento,
  type EventoParaRegla,
  type LineaPlanificada,
  type PlanDeHecho,
  type ReglaDeHecho,
} from '../plan-de-hecho.js';
import { lineaDeBanco } from './ayudas-de-reglas.js';
import { glosaDe } from './glosas.js';

export const RECURSO_DE_DECLARACIONES_DE_PLANILLA = 'planilla.declaraciones';
export const RECURSO_DE_ISR_DE_PLANILLA = 'planilla.pagos-de-isr';

type Declaracion = EventosDominio['planilla.declaracion_pagada'];

/**
 * Cada cuota cancela su pasivo con su llave (C4), y el ajuste a la cuota mínima el suyo. Si lo pagado pasa de eso, la
 * diferencia son recargos del IGSS y va a pérdidas no deducibles (C5); lo que la boleta trajo de menos por redondeo va a
 * otros ingresos. Pagar menos sin esa explicación deja el evento incompleto.
 */
function debeDeLasCuotas(datos: Declaracion, nombre: string): LineaPlanificada[] {
  const cuotas: [string, number][] = [
    ['laboral', datos.laboralCentavos],
    ['patronal', datos.patronalCentavos],
    ['irtra', datos.irtraCentavos],
    ['intecap', datos.intecapCentavos],
    ['ajuste_minimo', datos.ajusteCentavos ?? 0],
  ];
  const redondeo = datos.redondeoAFavorCentavos ?? 0;
  const recargos = datos.montoCentavos + redondeo - cuotas.reduce((suma, [, monto]) => suma + monto, 0);
  if (recargos < 0) throw new HechoIncompleto(nombre, 'montoCentavos (menor que las cuotas)');
  const lineas: LineaPlanificada[] = cuotas
    .filter(([, monto]) => monto > 0)
    .map(([llave, monto]) => ({ rol: 'cuotas_de_seguridad_social_por_pagar', llave, debe: monto, haber: 0 }));
  if (recargos > 0) lineas.push({ rol: 'perdidas_no_deducibles', debe: recargos, haber: 0 });
  return lineas;
}

const redondeoAFavor = (monto: number): LineaPlanificada[] =>
  monto > 0 ? [{ rol: 'otros_ingresos', debe: 0, haber: monto }] : [];

/** Pagar la declaración del IGSS cancela las cuotas por pagar contra el banco. */
export class ReglaDeDeclaracionPagada implements ReglaDeHecho {
  readonly nombres = ['planilla.declaracion_pagada'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<Declaracion>(evento);
    if (datos.montoCentavos <= 0) return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
    if (!datos.cuentaBancariaId) throw new HechoIncompleto(evento.nombre, 'cuentaBancariaId');
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: datos.fecha,
        glosa: glosaDe(`Pago de cuotas del IGSS, IRTRA e INTECAP de ${datos.mes.slice(0, 7)}`),
        origen: { modulo: RECURSO_DE_DECLARACIONES_DE_PLANILLA, documentoId: datos.declaracionId },
        lineas: [
          ...debeDeLasCuotas(datos, evento.nombre),
          ...redondeoAFavor(datos.redondeoAFavorCentavos ?? 0),
          lineaDeBanco(datos.cuentaBancariaId, { haber: datos.montoCentavos }),
        ],
      },
    };
  }
}

/** Anular el pago de una declaración: la partida contraria con la fecha de la anulación. */
export class ReglaDePagoDeDeclaracionAnulado implements ReglaDeHecho {
  readonly nombres = ['planilla.pago_de_declaracion_anulado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['planilla.pago_de_declaracion_anulado']>(evento);
    return {
      tipo: 'cancelacion',
      cancelacion: {
        fechaDelHecho: datos.fechaDeAnulacion,
        origen: { modulo: RECURSO_DE_DECLARACIONES_DE_PLANILLA, documentoId: datos.declaracionId },
        cancelacion: { forma: 'reversar' },
        motivo: `Pago de la declaración del IGSS de ${datos.mes.slice(0, 7)} anulado`,
      },
    };
  }
}

/** Pagar a la SAT el ISR retenido cancela `isr_de_asalariados_por_pagar` contra el banco (aparte de `isr_por_pagar`). */
export class ReglaDeIsrRetenidoPagado implements ReglaDeHecho {
  readonly nombres = ['planilla.isr_retenido_pagado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['planilla.isr_retenido_pagado']>(evento);
    if (datos.montoCentavos <= 0) return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
    if (!datos.cuentaBancariaId) throw new HechoIncompleto(evento.nombre, 'cuentaBancariaId');
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: datos.fecha,
        glosa: glosaDe(`Pago a la SAT del ISR retenido de ${datos.mes.slice(0, 7)}`),
        origen: { modulo: RECURSO_DE_ISR_DE_PLANILLA, documentoId: datos.pagoId },
        lineas: [
          { rol: 'isr_de_asalariados_por_pagar', debe: datos.montoCentavos, haber: 0 },
          lineaDeBanco(datos.cuentaBancariaId, { haber: datos.montoCentavos }),
        ],
      },
    };
  }
}

/** Anular el pago del ISR retenido: la partida contraria con la fecha de la anulación. */
export class ReglaDePagoDeIsrAnulado implements ReglaDeHecho {
  readonly nombres = ['planilla.pago_de_isr_anulado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['planilla.pago_de_isr_anulado']>(evento);
    return {
      tipo: 'cancelacion',
      cancelacion: {
        fechaDelHecho: datos.fechaDeAnulacion,
        origen: { modulo: RECURSO_DE_ISR_DE_PLANILLA, documentoId: datos.pagoId },
        cancelacion: { forma: 'reversar' },
        motivo: `Pago del ISR retenido de ${datos.mes.slice(0, 7)} anulado`,
      },
    };
  }
}
