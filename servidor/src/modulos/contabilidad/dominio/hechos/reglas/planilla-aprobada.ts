import { numeroConAnio } from '../../../../core/compartido/dominio/numero-con-anio.js';
import '../../../../core/contratos/planilla.contratos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import { datosDelEvento, type EventoParaRegla, type PlanDeHecho, type ReglaDeHecho } from '../plan-de-hecho.js';
import { glosaDe } from './glosas.js';
import { nombreEnGlosa } from './nombres-en-glosas.js';
import { lineasDeLiberacion, lineasDeNetos, lineasDeUnaLinea } from './planilla-lineas.js';

export const RECURSO_DE_PLANILLAS = 'planilla.planillas';

/** «Bono 14, julio 2026 a junio 2027» para la de una prestación anual; las demás, su tipo. */
function queSePaga({ tipo, periodoDePrestacion }: EventosDominio['planilla.planilla_aprobada']): string {
  if (!periodoDePrestacion) return tipo;
  const anio = Number(periodoDePrestacion.slice(0, 4));
  return `${nombreEnGlosa(tipo)}, julio ${anio} a junio ${anio + 1}`;
}

/**
 * Una planilla aprobada devenga el costo y las deudas (`docs/modulos/diseno-planilla.md` §9.3): gasto o costo por destino,
 * contra sueldos por pagar (el neto por persona), las cuotas por pagar con su llave, el ISR y las retenciones. Lo que
 * se paga por aguinaldo, Bono 14, vacaciones o indemnización carga primero su provisión y solo el exceso va al gasto (C2).
 * El finiquito libera lo que sobra de las provisiones de quien termina (P-33).
 */
export class ReglaDePlanillaAprobada implements ReglaDeHecho {
  readonly nombres = ['planilla.planilla_aprobada'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['planilla.planilla_aprobada']>(evento);
    const lineas = [
      ...datos.lineas.flatMap((linea) => lineasDeUnaLinea(linea, datos.politicas)),
      ...datos.liberaciones.flatMap((liberacion) => lineasDeLiberacion(liberacion, datos.politicas)),
      ...lineasDeNetos(datos.netos),
    ].filter(({ debe, haber }) => debe > 0 || haber > 0);
    if (lineas.length === 0) return { tipo: 'sin_partida', fechaDelHecho: datos.fechaDeDevengo };
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: datos.fechaDeDevengo,
        glosa: glosaDe(`Planilla ${numeroConAnio(datos.numero, datos.anio)} (${queSePaga(datos)})`),
        origen: { modulo: RECURSO_DE_PLANILLAS, documentoId: datos.planillaId },
        lineas,
      },
    };
  }
}

/** Anular una planilla aprobada: la partida contraria con la fecha de la anulación (el primer día abierto si cerró). */
export class ReglaDePlanillaAnulada implements ReglaDeHecho {
  readonly nombres = ['planilla.planilla_anulada'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['planilla.planilla_anulada']>(evento);
    return {
      tipo: 'cancelacion',
      cancelacion: {
        fechaDelHecho: datos.fechaDeAnulacion,
        origen: { modulo: RECURSO_DE_PLANILLAS, documentoId: datos.planillaId },
        cancelacion: { forma: 'reversar' },
        motivo: `Planilla ${numeroConAnio(datos.numero, datos.anio)} anulada`,
      },
    };
  }
}
