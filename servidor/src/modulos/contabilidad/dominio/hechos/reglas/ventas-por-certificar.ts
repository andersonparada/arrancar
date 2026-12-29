import '../../../../core/contratos/cuentas-por-cobrar-certificacion.contratos.js';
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
import { lineaDeLaNota } from './cobros-lineas.js';
import { glosaDe } from './glosas.js';
import { rolDelDineroAlCertificar } from './ventas-dinero.js';
import { planSinRegla } from './ventas-sin-regla.js';

/** El origen de lo que la venta asienta mientras no tiene factura (y de su ajuste): se deshace entero al certificar. */
export const RECURSO_DE_VENTAS_POR_CERTIFICAR = 'cuentas-por-cobrar.ventas-por-certificar';

type Pendiente =
  EventosDominio['cuentas-por-cobrar.venta_registrada'] | EventosDominio['cuentas-por-cobrar.venta_entregada'];
type Anulada = EventosDominio['cuentas-por-cobrar.venta_anulada'];
type Certificada = EventosDominio['cuentas-por-cobrar.venta_certificada'];
type Ajustada = EventosDominio['cuentas-por-cobrar.venta_sin_factura_ajustada'];

const origenDe = (ventaId: string) => ({ modulo: RECURSO_DE_VENTAS_POR_CERTIFICAR, documentoId: ventaId });

/** Sin recibo todavía: cada pago entra aquí, también el de tarjeta. */
const sinCuenta = ({ movimientoId, destinoDelDinero }: PagoDeVentaEnEvento) =>
  !movimientoId && !rolDelDineroAlCertificar(destinoDelDinero);

function lineaDelPago({ movimientoId, destinoDelDinero, montoCentavos }: PagoDeVentaEnEvento): LineaPlanificada {
  if (movimientoId) return lineaDeLaNota(movimientoId, montoCentavos);
  return { rol: rolDelDineroAlCertificar(destinoDelDinero)!, debe: montoCentavos, haber: 0 };
}

const restoDe = ({ totalCentavos, pagos }: Pendiente) =>
  pagos.reduce((resto, { montoCentavos }) => resto - montoCentavos, totalCentavos);

/** Lo que falta por pagar (crédito, anticipo aún sin aplicar o retención esperada) espera en Clientes por facturar. */
function lineas(datos: Pendiente): LineaPlanificada[] {
  const { clienteId, totalCentavos, pagos } = datos;
  const debe = restoDe(datos);
  return [
    ...pagos.map(lineaDelPago),
    ...(debe > 0 ? [{ rol: 'clientes_por_facturar' as const, clienteId, debe, haber: 0 }] : []),
    { rol: 'ventas_por_certificar', debe: 0, haber: totalCentavos },
  ];
}

/** Entregada y sin factura todavía: el dinero y lo que falta contra «Ventas por certificar», por el total. */
export function planDeLaVentaPendiente(evento: EventoParaRegla, datos: Pendiente): PlanDeHecho {
  if (datos.pagos.some(sinCuenta)) {
    return planSinRegla(evento, { porQue: 'La venta se pagó sin dinero o con un medio que no tiene cuenta.' });
  }
  if (restoDe(datos) > 0 && !datos.clienteId) {
    return planSinRegla(evento, { porQue: 'La venta quedó debiendo y no dice de qué cliente.' });
  }
  return {
    tipo: 'partida',
    partida: {
      fechaDelHecho: datos.fecha,
      glosa: glosaDe('Venta entregada y sin factura todavía'),
      origen: origenDe(datos.ventaId),
      lineas: lineas(datos),
    },
  };
}

/** Anulada sin certificar: se deshacen la pendiente y su ajuste con la fecha de la anulación. */
export function planDeLaAnulacionPendiente({ ventaId, fecha }: Anulada): PlanDeHecho {
  return {
    tipo: 'cancelacion',
    cancelacion: {
      fechaDelHecho: fecha,
      origen: origenDe(ventaId),
      cancelacion: { forma: 'reversar' },
      motivo: 'Venta anulada sin certificar',
    },
  };
}

const mismoMes = (una: string, otra: string): boolean => una.slice(0, 7) === otra.slice(0, 7);

/**
 * Al certificarse se deshace entera la partida pendiente; la factura y el recibo corren con sus reglas. En el mes de la
 * entrega es como si la pendiente no hubiera existido (con el mes cerrado, se reversa); en otro mes se reversa con la
 * fecha de la factura (contador, C6).
 */
export class ReglaDeVentaCertificada implements ReglaDeHecho {
  readonly nombres = ['cuentas-por-cobrar.venta_certificada'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const { ventaId, fecha, fechaDeLaEntrega } = datosDelEvento<Certificada>(evento);
    return {
      tipo: 'cancelacion',
      cancelacion: {
        fechaDelHecho: fecha,
        origen: origenDe(ventaId),
        cancelacion: mismoMes(fecha, fechaDeLaEntrega) ? { forma: 'cancelar', sinVeto: true } : { forma: 'reversar' },
        motivo: 'La factura de la venta se certificó',
      },
    };
  }
}

function lineasDelAjuste({ totalCentavos, ivaCentavos, ingresos }: Ajustada): LineaPlanificada[] {
  const iva = { rol: 'iva_pendiente_de_documentar' as const, debe: 0, haber: ivaCentavos };
  return [
    { rol: 'ventas_por_certificar', debe: totalCentavos, haber: 0 },
    ...ingresos.map(({ conceptoDeIngresoId: llave, montoCentavos }) => ({
      ...{ rol: 'ingresos_por_ventas' as const, llave, debe: 0 },
      haber: montoCentavos,
    })),
    ...(ivaCentavos > 0 ? [iva] : []),
  ];
}

const alReves = (lineas: LineaPlanificada[]): LineaPlanificada[] =>
  lineas.map((linea) => ({ ...linea, debe: linea.haber, haber: linea.debe }));

/**
 * A fin de mes, lo entregado sin factura es ingreso y su IVA queda pendiente de documentar. Si cuando se confirma ya se
 * certificó o se anuló, el ajuste y su reversa entran juntos (contador, C7).
 */
export class ReglaDeVentaSinFacturaAjustada implements ReglaDeHecho {
  readonly nombres = ['cuentas-por-cobrar.venta_sin_factura_ajustada'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<Ajustada>(evento);
    const lineas = lineasDelAjuste(datos);
    const ajuste = {
      fechaDelHecho: datos.fecha,
      glosa: glosaDe('Venta entregada sin factura al terminar el mes'),
      origen: origenDe(datos.ventaId),
      lineas,
    };
    if (!datos.cerradaEl) return { tipo: 'partida', partida: ajuste };
    const reversa = { ...ajuste, fechaDelHecho: datos.cerradaEl, glosa: glosaDe('Se deshace el ajuste de fin de mes') };
    return { tipo: 'partidas', partidas: [ajuste, { ...reversa, lineas: alReves(lineas) }] };
  }
}
