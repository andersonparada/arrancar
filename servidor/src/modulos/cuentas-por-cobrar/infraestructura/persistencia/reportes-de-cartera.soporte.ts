import { enTransaccionSegura } from '../../../core/compartido/pruebas/en-transaccion-segura.js';
import { saldoAFavor, saldoPorCobrar } from '../../dominio/reportes-de-cartera/cartera-al-corte.js';
import { armarEstadoDeCuenta } from '../../dominio/reportes-de-cartera/estado-de-cuenta.js';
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
