import '../../../../core/contratos/cuentas-por-cobrar-ventas.contratos.js';
import type { PagoDeVentaEnEvento } from '../../../../core/contratos/cuentas-por-cobrar-ventas.contratos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import {
  datosDelEvento,
  type EventoParaRegla,
  type LineaPlanificada,
  type PlanDeHecho,
  type ReglaDeHecho,
} from '../plan-de-hecho.js';
import { glosaDe } from './glosas.js';
import { RECURSO_DE_VENTAS, rolDelDinero } from './ventas-dinero.js';
import { planDeLaVentaPendiente, planDeLaAnulacionPendiente } from './ventas-por-certificar.js';
import { planSinRegla } from './ventas-sin-regla.js';

type Vendida =
  EventosDominio['cuentas-por-cobrar.venta_registrada'] | EventosDominio['cuentas-por-cobrar.venta_entregada'];

/** Por qué una venta sin factura todavía no tiene partida; `null` si la tiene. */
function porQueSinRegla({ inscrita, regimenIva, lineas, pagos }: Vendida): string | null {
  if (inscrita && !regimenIva) return 'La venta no dice el régimen de IVA de la empresa.';
  if (inscrita && regimenIva === 'general') {
    return 'La venta sin factura en el régimen general debe llevar el IVA pendiente, que todavía no se registra solo.';
  }
  if (lineas.some((linea) => linea.tipo === 'combo' || linea.esComponenteDeCombo)) {
    return 'La venta lleva un combo, que todavía no se registra solo.';
  }
  const sinCuenta = pagos.some((pago) => !pago.cobroId && !rolDelDinero(pago.destinoDelDinero));
  return sinCuenta ? 'La venta se pagó con tarjeta o sin dinero, que todavía no se registra solo.' : null;
}

/** El dinero sin recibo (con recibo lo dice el cobro); lo demás queda a cargo del cliente hasta que se cobre. */
function cargos({ clienteId, totalCentavos, pagos }: Vendida): LineaPlanificada[] {
  const sinRecibo = pagos.filter((pago): pago is PagoDeVentaEnEvento => !pago.cobroId);
  const enDinero = sinRecibo.map((pago) => ({
    rol: rolDelDinero(pago.destinoDelDinero)!,
    debe: pago.montoCentavos,
    haber: 0,
  }));
  const debe = totalCentavos - enDinero.reduce((suma, linea) => suma + linea.debe, 0);
  return [...enDinero, { rol: 'clientes', clienteId, debe, haber: 0 }];
}

/** Las ventas por concepto de ingreso, que es la llave de su cuenta. */
function ingresos({ lineas }: Vendida): LineaPlanificada[] {
  const porConcepto = new Map<string | null, number>();
  for (const { conceptoDeIngresoId, totalCentavos } of lineas) {
    porConcepto.set(conceptoDeIngresoId, (porConcepto.get(conceptoDeIngresoId) ?? 0) + totalCentavos);
  }
  return [...porConcepto].map(([llave, haber]) => ({ rol: 'ingresos_por_ventas', llave, debe: 0, haber }));
}

function planDeLaVenta(evento: EventoParaRegla, datos: Vendida): PlanDeHecho {
  if (datos.clase === 'formal') {
    return datos.pendienteDeCertificar
      ? planDeLaVentaPendiente(evento, datos)
      : { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
  }
  const porQue = porQueSinRegla(datos);
  if (porQue) return planSinRegla(evento, { porQue });
  return {
    tipo: 'partida',
    partida: {
      fechaDelHecho: datos.fecha,
      glosa: glosaDe('Venta sin factura'),
      origen: { modulo: RECURSO_DE_VENTAS, documentoId: datos.ventaId },
      lineas: [...cargos(datos), ...ingresos(datos)],
      soloSiCambiaDeCuenta: true,
    },
  };
}

/**
 * La venta sin factura es ingreso cuando se entrega; la que lleva factura sale del Libro de ventas y de sus cobros
 * (`docs/modulos/diseno-ventas-y-caja.md`, VCJ-12). El pedido sin entregar no es venta todavía.
 */
export class ReglaDeVentaRegistrada implements ReglaDeHecho {
  readonly nombres = ['cuentas-por-cobrar.venta_registrada'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['cuentas-por-cobrar.venta_registrada']>(evento);
    if (datos.entrega === 'pendiente') return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
    return planDeLaVenta(evento, datos);
  }
}

/** El pedido que se entrega: recién ahora es una venta. */
export class ReglaDeVentaEntregada implements ReglaDeHecho {
  readonly nombres = ['cuentas-por-cobrar.venta_entregada'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    return planDeLaVenta(evento, datosDelEvento<EventosDominio['cuentas-por-cobrar.venta_entregada']>(evento));
  }
}

/** Anular una venta que ya tenía su ingreso: partida contraria con la fecha de la anulación. */
export class ReglaDeVentaAnulada implements ReglaDeHecho {
  readonly nombres = ['cuentas-por-cobrar.venta_anulada'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['cuentas-por-cobrar.venta_anulada']>(evento);
    if (datos.entregada && datos.pendienteDeCertificar) return planDeLaAnulacionPendiente(datos);
    if (datos.clase === 'formal' || !datos.entregada) return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
    return {
      tipo: 'cancelacion',
      cancelacion: {
        fechaDelHecho: datos.fecha,
        origen: { modulo: RECURSO_DE_VENTAS, documentoId: datos.ventaId },
        cancelacion: { forma: 'reversar' },
        motivo: 'Venta anulada en Ventas',
      },
    };
  }
}
