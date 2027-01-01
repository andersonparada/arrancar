import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { destinoDeLoEntregado } from '../../../dominio/dinero-de-una-devolucion.js';
import { DevolucionDeVentaRegistrada } from '../../../dominio/eventos-de-devolucion-de-venta.js';
import type { PlanDeDevolucion } from './preparador.js';

export interface DevolucionPorPublicar {
  operador: Operador;
  plan: PlanDeDevolucion;
  devolucionId: string;
  fecha: string;
}

/** De dónde salió el dinero de la devolución. */
export const destinoDelPlan = ({ medio, turno, porBancos }: Pick<PlanDeDevolucion, 'medio' | 'turno' | 'porBancos'>) =>
  destinoDeLoEntregado({ medio: medio!.clase, conTurno: turno !== null, porBancos: porBancos !== null });

/** Lo que el evento dice de cada línea: las de componentes de combo no llevan dinero. */
function lineasDe({ filas, vendidas }: PlanDeDevolucion) {
  return filas.flatMap((fila) => {
    const vendida = vendidas.find((linea) => linea.lineaId === fila.lineaId)!;
    if (fila.montoCentavos === 0) return [];
    const { conceptoDeIngresoId, tipo, claseFiscal } = vendida;
    const { ivaCentavos } = fila;
    const linea = { conceptoDeIngresoId, tipo, claseFiscal, totalCentavos: fila.montoCentavos };
    return [{ ...linea, ...(ivaCentavos !== undefined && { ivaCentavos }) }];
  });
}

export function eventoDeDevolucionDeVenta({ operador, plan, devolucionId, fecha }: DevolucionPorPublicar) {
  const { venta, totalCentavos, reparto, medio } = plan;
  // Lo que se entrega sin pasar por la cartera: sale de la caja y Contabilidad no lo ve en Clientes.
  const sinCartera = medio && !reparto.porLaCartera;
  return new DevolucionDeVentaRegistrada({
    ...{ empresaId: operador.empresaId, devolucionId, ventaId: venta.id, clase: venta.clase, fecha },
    ...{ clienteId: venta.clienteId, inscrita: venta.inscrita, regimenIva: venta.regimenIva, totalCentavos },
    ...{ condicion: venta.condicion },
    lineas: lineasDe(plan),
    ...(plan.porRegularizar && { porRegularizar: true }),
    directo: sinCartera ? { montoCentavos: reparto.entregadoCentavos, destinoDelDinero: destinoDelPlan(plan) } : null,
  });
}
