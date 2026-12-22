import '../../../../core/contratos/planilla.contratos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import { CondonacionDeAnticipoPendiente, HechoIncompleto } from '../errores-de-hechos.js';
import {
  datosDelEvento,
  type EventoParaRegla,
  type LineaPlanificada,
  type PlanDeHecho,
  type ReglaDeHecho,
} from '../plan-de-hecho.js';
import { lineaDeBanco } from './ayudas-de-reglas.js';
import { glosaDe } from './glosas.js';

export const RECURSO_DE_ANTICIPOS_DE_PLANILLA = 'planilla.anticipos';

type Pagado = EventosDominio['planilla.anticipo_pagado'];

/** De dónde sale el anticipo: el banco de su movimiento, el efectivo de un retiro o la caja general sin banco (§9.3). */
function haberDelAnticipo(datos: Pagado, nombre: string): LineaPlanificada {
  if (datos.forma === 'efectivo_sin_banco') {
    return { rol: 'caja_general_de_planilla', debe: 0, haber: datos.montoCentavos };
  }
  if (datos.forma === 'efectivo_de_retiro') {
    return { rol: 'efectivo_para_planilla', debe: 0, haber: datos.montoCentavos };
  }
  if (!datos.cuentaBancariaId) throw new HechoIncompleto(nombre, 'cuentaBancariaId');
  return lineaDeBanco(datos.cuentaBancariaId, { haber: datos.montoCentavos });
}

const glosaDelAnticipo = ({ forma, fechaDeEntrega }: Pagado): string =>
  fechaDeEntrega === undefined
    ? `Anticipo de salario entregado (${forma})`
    : `Entregado el ${fechaDeEntrega.split('-').reverse().join('/')}, registrado al corregir el anticipo de otra persona`;

/**
 * Entregar un anticipo: nace la cuenta por cobrar al trabajador (su auxiliar) contra el banco o la caja. No se retiene ISR
 * ni se calcula IGSS: eso pasa cuando se devenga en la planilla que lo descuenta. Los movimientos de Bancos que tienen
 * origen no hacen partida propia, así que esta es la única partida del anticipo.
 */
export class ReglaDeAnticipoDePlanillaPagado implements ReglaDeHecho {
  readonly nombres = ['planilla.anticipo_pagado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<Pagado>(evento);
    if (datos.montoCentavos <= 0) return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: datos.fecha,
        glosa: glosaDe(glosaDelAnticipo(datos)),
        origen: { modulo: RECURSO_DE_ANTICIPOS_DE_PLANILLA, documentoId: datos.descuentoId },
        lineas: [
          { rol: 'cuentas_por_cobrar_a_empleados', terceroId: datos.terceroId, debe: datos.montoCentavos, haber: 0 },
          haberDelAnticipo(datos, evento.nombre),
        ],
      },
    };
  }
}

/**
 * Anular un anticipo: si el dinero volvió por Bancos, la partida contraria con la fecha de la anulación (la original no se
 * toca). Una condonación (entregado sin devolución, o cerrado con saldo) queda como hecho pendiente visible hasta que el
 * contador decida su tratamiento: no mueve la cuenta por cobrar.
 * @throws CondonacionDeAnticipoPendiente
 */
export class ReglaDeAnticipoDePlanillaAnulado implements ReglaDeHecho {
  readonly nombres = ['planilla.anticipo_anulado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['planilla.anticipo_anulado']>(evento);
    if (datos.tipo === 'condonacion') {
      throw new CondonacionDeAnticipoPendiente({ terceroId: datos.terceroId, fecha: datos.fechaDeAnulacion });
    }
    return {
      tipo: 'cancelacion',
      cancelacion: {
        fechaDelHecho: datos.fechaDeAnulacion,
        origen: { modulo: RECURSO_DE_ANTICIPOS_DE_PLANILLA, documentoId: datos.descuentoId },
        cancelacion: { forma: 'reversar' },
        motivo: 'Anticipo de salario anulado: el dinero volvió',
      },
    };
  }
}
