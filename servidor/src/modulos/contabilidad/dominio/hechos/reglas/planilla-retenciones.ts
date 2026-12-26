import { anioConNumero } from '../../../../core/compartido/dominio/numero-con-anio.js';
import '../../../../core/contratos/planilla-retenciones.contratos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import { HechoIncompleto } from '../errores-de-hechos.js';
import {
  datosDelEvento,
  type EventoParaRegla,
  type LineaPlanificada,
  type PlanDeHecho,
  type ReglaDeHecho,
} from '../plan-de-hecho.js';
import { formaSegunBancos, lineaDeBanco } from './ayudas-de-reglas.js';
import { glosaDe } from './glosas.js';
import { lineaDelRolDeOrigen } from './planilla-origen-de-descuentos.js';

export const RECURSO_DE_PAGOS_DE_RETENCIONES = 'planilla.pagos-de-retenciones';

type Pagada = EventosDominio['planilla.retencion_pagada'];

/** De dónde sale: el banco del movimiento o, sin Bancos, la caja general, fuera cual fuera el medio. */
function haberDelPago(datos: Pagada, nombre: string): LineaPlanificada {
  const monto = datos.montoCentavos;
  if (datos.forma === 'sin_banco') return { rol: 'caja_general_de_planilla', debe: 0, haber: monto };
  if (!datos.cuentaBancariaId) throw new HechoIncompleto(nombre, 'cuentaBancariaId');
  return lineaDeBanco(datos.cuentaBancariaId, { haber: monto });
}

/**
 * Pagar a un tercero lo retenido cancela `retenciones_a_terceros_por_pagar` contra el banco o la caja general. El debe es
 * **una sola línea por el total**, con el tercero acreditado y, en un embargo, la misma descripción y reserva del haber de
 * la planilla: una línea por renglón mostraría en el diario qué parte estaba en disputa (§43.16, A5).
 */
export class ReglaDeRetencionPagada implements ReglaDeHecho {
  readonly nombres = ['planilla.retencion_pagada'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<Pagada>(evento);
    const { beneficiarioTerceroId } = datos;
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: datos.fecha,
        glosa: glosaDe(`Pago ${anioConNumero(datos.anio, datos.numero)} de retenciones a terceros`),
        origen: { modulo: RECURSO_DE_PAGOS_DE_RETENCIONES, documentoId: datos.pagoId },
        lineas: [
          lineaDelRolDeOrigen({ ...datos, terceroId: beneficiarioTerceroId }, { debe: datos.montoCentavos }),
          haberDelPago(datos, evento.nombre),
        ],
      },
    };
  }
}

/** Anular ese pago: se cancela si Bancos no dejó inverso; si no, la partida contraria con la fecha de la anulación. */
export class ReglaDePagoDeRetencionAnulado implements ReglaDeHecho {
  readonly nombres = ['planilla.pago_de_retencion_anulado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['planilla.pago_de_retencion_anulado']>(evento);
    return {
      tipo: 'cancelacion',
      cancelacion: {
        fechaDelHecho: datos.fechaDeAnulacion,
        origen: { modulo: RECURSO_DE_PAGOS_DE_RETENCIONES, documentoId: datos.pagoId },
        cancelacion: formaSegunBancos(datos.anulacionEnBancos),
        motivo: `Pago ${anioConNumero(datos.anio, datos.numero)} de retenciones anulado`,
      },
    };
  }
}

export const RECURSO_DE_REASIGNACIONES_DE_RETENCIONES = 'planilla.reasignaciones-de-retenciones';

type Reasignada = EventosDominio['planilla.retencion_reasignada'];

/** Cada lado con su tercero, su descripción neutra y su reserva; se asienta aunque sea el mismo beneficiario. */
const ladoDe = (lado: Reasignada['origen'], importe: { debe: number } | { haber: number }): LineaPlanificada =>
  lineaDelRolDeOrigen({ ...lado, terceroId: lado.beneficiarioTerceroId }, importe);

/** Lo retenido deja de deberse al beneficiario de una orden y se le debe al de la otra. */
export class ReglaDeRetencionReasignada implements ReglaDeHecho {
  readonly nombres = ['planilla.retencion_reasignada'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const { autorizacionId, fecha, montoCentavos, origen, destino } = datosDelEvento<Reasignada>(evento);
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: fecha,
        glosa: glosaDe('Reasignación de retenciones a terceros'),
        origen: { modulo: RECURSO_DE_REASIGNACIONES_DE_RETENCIONES, documentoId: autorizacionId },
        lineas: [ladoDe(origen, { debe: montoCentavos }), ladoDe(destino, { haber: montoCentavos })],
      },
    };
  }
}

/** Quitado el traslado, la partida contraria con la fecha en que se quitó. */
export class ReglaDeReasignacionDeRetencionQuitada implements ReglaDeHecho {
  readonly nombres = ['planilla.reasignacion_de_retencion_quitada'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const { autorizacionId, fecha } = datosDelEvento<Reasignada>(evento);
    return {
      tipo: 'cancelacion',
      cancelacion: {
        fechaDelHecho: fecha,
        origen: { modulo: RECURSO_DE_REASIGNACIONES_DE_RETENCIONES, documentoId: autorizacionId },
        cancelacion: { forma: 'reversar' },
        motivo: 'Reasignación de retenciones quitada',
      },
    };
  }
}
