import '../../../../core/contratos/cuentas-por-cobrar.contratos.js';
import '../../../../core/contratos/cuentas-por-cobrar-devoluciones-de-venta.contratos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import {
  datosDelEvento,
  type EventoParaRegla,
  type LineaPlanificada,
  type PlanDeHecho,
  type ReglaDeHecho,
} from '../plan-de-hecho.js';
import { lineaDeBanco } from './ayudas-de-reglas.js';
import { delCliente } from './cobros-lineas.js';
import { glosaDe } from './glosas.js';
import { rolDelDinero } from './ventas-dinero.js';
import { planSinRegla } from './ventas-sin-regla.js';

export const RECURSO_DE_DEVOLUCIONES_DE_VENTA = 'cuentas-por-cobrar.devoluciones-de-venta';
export const RECURSO_DE_SALDOS_DEVUELTOS = 'cuentas-por-cobrar.devoluciones';

type Devuelta = EventosDominio['cuentas-por-cobrar.devolucion_de_venta_registrada'];
type SaldoDevuelto = EventosDominio['cuentas-por-cobrar.devolucion_registrada'];

/** Por qué una devolución sin factura todavía no tiene partida (las mismas razones que su venta); `null` si la tiene. */
function porQueSinRegla({ inscrita, regimenIva, lineas, directo }: Devuelta): string | null {
  if (inscrita && !regimenIva) return 'La venta no dice el régimen de IVA de la empresa.';
  if (inscrita && regimenIva === 'general') {
    return 'La venta sin factura en el régimen general debe llevar el IVA pendiente, que todavía no se registra solo.';
  }
  if (lineas.some((linea) => linea.tipo === 'combo'))
    return 'La venta lleva un combo, que todavía no se registra solo.';
  if (directo && !rolDelDinero(directo.destinoDelDinero)) {
    return 'El dinero salió con tarjeta, que todavía no se registra solo.';
  }
  return null;
}

/** Las ventas que se rebajan, por concepto de ingreso (la llave de su cuenta). */
function ingresos({ lineas }: Devuelta): LineaPlanificada[] {
  const porConcepto = new Map<string | null, number>();
  for (const { conceptoDeIngresoId, totalCentavos } of lineas) {
    porConcepto.set(conceptoDeIngresoId, (porConcepto.get(conceptoDeIngresoId) ?? 0) + totalCentavos);
  }
  return [...porConcepto].map(([llave, debe]) => ({ rol: 'ingresos_por_ventas', llave, debe, haber: 0 }));
}

/** El dinero que salió sin pasar por la cartera; el resto rebaja lo del cliente en Clientes. */
function contrapartida({ clienteId, totalCentavos, directo }: Devuelta): LineaPlanificada[] {
  const enDinero = directo?.montoCentavos ?? 0;
  return [
    ...(directo ? [{ rol: rolDelDinero(directo.destinoDelDinero)!, debe: 0, haber: enDinero }] : []),
    ...(totalCentavos > enDinero
      ? [{ ...delCliente('clientes', clienteId!), debe: 0, haber: totalCentavos - enDinero }]
      : []),
  ];
}

const planDeLaDevolucion = (datos: Devuelta, glosa: string, rebajas: LineaPlanificada[]): PlanDeHecho => ({
  tipo: 'partida',
  partida: {
    fechaDelHecho: datos.fecha,
    glosa: glosaDe(glosa),
    origen: { modulo: RECURSO_DE_DEVOLUCIONES_DE_VENTA, documentoId: datos.devolucionId },
    lineas: [...rebajas, ...contrapartida(datos)],
  },
});

/**
 * Sin nota de crédito el libro no bajó: lo devuelto se anota aparte, por su valor, hasta que el contador lo regularice.
 */
function planPorRegularizar(evento: EventoParaRegla, datos: Devuelta): PlanDeHecho {
  if (datos.directo && !rolDelDinero(datos.directo.destinoDelDinero)) {
    return planSinRegla(evento, { porQue: 'El dinero salió con tarjeta, que todavía no se registra solo.' });
  }
  const porRegularizar = { rol: 'devoluciones_por_regularizar' as const, debe: datos.totalCentavos, haber: 0 };
  return planDeLaDevolucion(datos, 'Devolución sin nota de crédito, por regularizar', [porRegularizar]);
}

/**
 * La devolución sin factura rebaja las ventas contra la deuda del cliente o contra el dinero que salió. Con factura no
 * lleva partida propia: la hace su nota.
 */
export class ReglaDeDevolucionDeVentaRegistrada implements ReglaDeHecho {
  readonly nombres = ['cuentas-por-cobrar.devolucion_de_venta_registrada'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<Devuelta>(evento);
    if (datos.porRegularizar) return planPorRegularizar(evento, datos);
    if (datos.clase === 'formal') return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
    const porQue = porQueSinRegla(datos);
    if (porQue) return planSinRegla(evento, { porQue });
    return planDeLaDevolucion(datos, 'Devolución de venta sin factura', ingresos(datos));
  }
}

/** La línea de donde salió el dinero; `null` si no se sabe o todavía no tiene cuenta. */
function lineaDeSalida({ destinoDelDinero, cuentaBancariaId, montoCentavos }: SaldoDevuelto): LineaPlanificada | null {
  if (!destinoDelDinero) return null;
  if (destinoDelDinero === 'banco' && cuentaBancariaId) return lineaDeBanco(cuentaBancariaId, { haber: montoCentavos });
  const rol = rolDelDinero(destinoDelDinero);
  return rol ? { rol, debe: 0, haber: montoCentavos } : null;
}

/** Lo que salía de una nota estaba en Clientes; lo de un recibo, en Anticipos. */
const loQueSeDevuelve = ({ clienteId, origenes }: SaldoDevuelto): LineaPlanificada[] =>
  origenes.map(({ abonoId, montoCentavos }) => ({
    ...delCliente(abonoId ? 'clientes' : 'anticipos_de_clientes', clienteId),
    debe: montoCentavos,
    haber: 0,
  }));

/** La entrega de un saldo a favor: se descarga lo que se le debía al cliente y sale el dinero. */
export class ReglaDeSaldoDevuelto implements ReglaDeHecho {
  readonly nombres = ['cuentas-por-cobrar.devolucion_registrada'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<SaldoDevuelto>(evento);
    const salida = lineaDeSalida(datos);
    if (!salida) return planSinRegla(evento, { porQue: 'No se sabe de qué cuenta salió el dinero devuelto.' });
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: datos.fecha,
        glosa: glosaDe('Devolución de saldo a favor'),
        origen: { modulo: RECURSO_DE_SALDOS_DEVUELTOS, documentoId: datos.devolucionId },
        lineas: [...loQueSeDevuelve(datos), salida],
      },
    };
  }
}

/** Anular cualquiera de las dos: la partida contraria con la fecha de la anulación. */
export class ReglaDeDevolucionDeVentasAnulada implements ReglaDeHecho {
  readonly nombres = [
    'cuentas-por-cobrar.devolucion_de_venta_anulada',
    'cuentas-por-cobrar.devolucion_anulada',
  ] as const;

  planear({ nombre, datos }: EventoParaRegla): PlanDeHecho {
    const { devolucionId, fechaDeAnulacion } = datos as { devolucionId: string; fechaDeAnulacion: string };
    const esDeVenta = nombre === 'cuentas-por-cobrar.devolucion_de_venta_anulada';
    const modulo = esDeVenta ? RECURSO_DE_DEVOLUCIONES_DE_VENTA : RECURSO_DE_SALDOS_DEVUELTOS;
    return {
      tipo: 'cancelacion',
      cancelacion: {
        fechaDelHecho: fechaDeAnulacion,
        origen: { modulo, documentoId: devolucionId },
        cancelacion: { forma: 'reversar' },
        motivo: 'Devolución anulada en Ventas',
      },
    };
  }
}
