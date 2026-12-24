/** Lo que conviene tener a mano en el comercio. Puro. */
import * as vivo from '../comercio/en-vivo.js';
import type { PlanDelComercio } from '../comercio/plan.js';
import type { CifrasDeLaHoja } from './comercio-cifras.js';
import { fechaCorta, quetzales } from './formato.js';
import { menu } from './pantallas.js';

export function aManoDelComercio(cifras: CifrasDeLaHoja, { fechaDeInicio, dia }: PlanDelComercio): string[] {
  const despues = vivo.despuesDelGuion(cifras);
  return [
    `Banco (${menu('saldosPorCuenta')}): ${quetzales(cifras.banco)}; después del cobro y del pago, ${quetzales(despues.banco)}.`,
    `Dinero guardado sin depositar (${menu('reportesDeVentas')}, «Cobrado sin caja ni banco», del ${fechaCorta(fechaDeInicio)} al ${fechaCorta(dia)}, «Valores por depositar»): ${quetzales(cifras.guardado)}.`,
    `Existencia en bodega (${menu('existencias')}, el «valor total» de arriba): ${quetzales(cifras.existencia)}; al terminar, ${quetzales(despues.existencia)}.`,
    'El banco no es dinero libre: los impuestos del comercio se dejaron fuera de la demo.',
    'Si preguntan por los pedidos por entregar: “Es para lo que se cobra hoy y se lleva mañana”.',
  ];
}
