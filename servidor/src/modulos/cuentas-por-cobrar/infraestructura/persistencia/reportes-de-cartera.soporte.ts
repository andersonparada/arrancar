import { expect } from 'vitest';
import { enTransaccionSegura } from '../../../core/compartido/pruebas/en-transaccion-segura.js';
import { armarAntiguedad } from '../../dominio/reportes-de-cartera/antiguedad.js';
import {
  filtrarPorClase,
  saldoAFavor,
  saldoPorCobrar,
  type FiltroDeClase,
} from '../../dominio/reportes-de-cartera/cartera-al-corte.js';
import { armarCobrosRealizados } from '../../dominio/reportes-de-cartera/cobros-realizados.js';
import { armarEstadoDeCuenta } from '../../dominio/reportes-de-cartera/estado-de-cuenta.js';
import type { Rango } from '../../dominio/reportes-de-cartera/rango.js';
import { armarSaldosPorCliente } from '../../dominio/reportes-de-cartera/saldos.js';
import { ConsultasDeReportesDeCarteraDrizzle } from './consultas-de-reportes-de-cartera.drizzle.js';
import { contextoDe, type Escenario } from './escenario.soporte.js';

/** Lo que el cliente del escenario debe (menos lo que tiene a favor) según la cartera al corte. */
export const netoSegunLaCartera = (e: Escenario, corte: string): Promise<number> =>
  enTransaccionSegura(contextoDe(e, e.usuarioA), async () => {
    const cartera = await new ConsultasDeReportesDeCarteraDrizzle().carteraAl(corte, e.clienteId);
    return saldoPorCobrar(cartera) - saldoAFavor(cartera);
  });

/** El saldo final de su estado de cuenta hasta esa fecha. */
export const netoSegunElEstado = (e: Escenario, corte: string): Promise<number> =>
  enTransaccionSegura(contextoDe(e, e.usuarioA), async () => {
    const hechos = await new ConsultasDeReportesDeCarteraDrizzle().hechosDelCliente(e.clienteId, corte);
    const opciones = { desde: corte, hasta: corte, clase: 'todas' as const, mostrarAnulados: true };
    return armarEstadoDeCuenta(hechos, opciones).saldoFinalCentavos;
  });

const CLASES: FiltroDeClase[] = ['todas', 'formal', 'control'];

/** El neto de un cliente a un corte según cada reporte: antigüedad, saldos por cliente y estado de cuenta. */
export const netosPorReporte = (
  e: Escenario,
  clienteId: string,
  { corte, clase }: { corte: string; clase: FiltroDeClase },
) =>
  enTransaccionSegura(contextoDe(e, e.usuarioA), async () => {
    const consultas = new ConsultasDeReportesDeCarteraDrizzle();
    const { cartera } = filtrarPorClase(await consultas.carteraAl(corte, clienteId), clase);
    const opciones = { corte, tramos: [30, 60, 90], por: 'vencimiento' as const, aniosDeAviso: 2 };
    const antiguedad = armarAntiguedad(cartera, opciones).totales;
    const hechos = await consultas.hechosDelCliente(clienteId, corte);
    const estado = armarEstadoDeCuenta(hechos, { desde: corte, hasta: corte, clase, mostrarAnulados: false });
    return {
      antiguedad: antiguedad.totalCentavos - antiguedad.aFavorCentavos,
      saldos: armarSaldosPorCliente(cartera, corte).totales.netoCentavos,
      estado: estado.saldoFinalCentavos,
    };
  });

/** Los tres reportes dan lo esperado en cada clase, y «Todas» es la suma. */
export async function esperarPorClase(
  e: Escenario,
  clienteId: string,
  { corte, formal, control }: { corte: string; formal: number; control: number },
): Promise<void> {
  const esperado = { todas: formal + control, formal, control };
  for (const clase of CLASES) {
    const neto = esperado[clase];
    const netos = await netosPorReporte(e, clienteId, { corte, clase });
    expect([corte, clase, netos]).toEqual([corte, clase, { antiguedad: neto, saldos: neto, estado: neto }]);
  }
}

/** Lo cobrado al cliente en el período según cada filtro de clase. */
export const cobradoPorClase = (e: Escenario, clienteId: string, rango: Rango) =>
  enTransaccionSegura(contextoDe(e, e.usuarioA), async () => {
    const filas = await new ConsultasDeReportesDeCarteraDrizzle().cobrosDelPeriodo({ ...rango, clienteId });
    const de = (clase: FiltroDeClase) => armarCobrosRealizados(filas, { ...rango, clase }).totales.cobradoCentavos;
    return { formal: de('formal'), control: de('control'), todas: de('todas') };
  });
