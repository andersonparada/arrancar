/** La respuesta de un vistazo: ¿alcanza el dinero?, y si no, en qué mes falta. Sin Vue. */
import { formatearMes, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { DineroPorMes, PendienteDeDinero } from '../../servicios/dinero.api';
import { aCentavos, deCentavos } from '../presupuestos/montos';

export interface Respuesta {
  /** `regular`: alcanza, pero la cuenta está a medias. */
  tono: 'bien' | 'mal' | 'regular';
  titulo: string;
  explicacion: string;
  salvedades: string[];
  /** El mes al que lleva el botón «Ver». */
  mes: string | null;
}

export const sumar = (montos: readonly string[]): string =>
  deCentavos(montos.reduce((total, monto) => total + aCentavos(monto), 0));

const totalDe = (pendientes: readonly PendienteDeDinero[]) => formatearMonto(sumar(pendientes.map((p) => p.monto)));

export const sinPresupuesto = ({ avisos }: DineroPorMes): boolean => avisos.includes('sin_presupuesto_principal');

function salvedadesDe(dinero: DineroPorMes): string[] {
  const salvedades: string[] = [];
  if (dinero.incompleto) salvedades.push('Cifras incompletas: hay fondos o cuentas que usted no puede ver.');
  if (sinPresupuesto(dinero))
    salvedades.push('No hay un presupuesto principal: solo cuenta lo que ya tiene, debe y le deben.');
  if (dinero.porResponder.length)
    salvedades.push(`Ya restamos ${totalDe(dinero.porResponder)} atrasados que faltan por responder.`);
  if (dinero.sinConfirmar.length)
    salvedades.push(`No sumamos ${totalDe(dinero.sinConfirmar)} que esperaba recibir y no han llegado.`);
  return salvedades;
}

/** El mes en que menos queda. */
const masBajo = ({ meses }: DineroPorMes) =>
  meses.reduce((bajo, mes) => (aCentavos(mes.termina) < aCentavos(bajo.termina) ? mes : bajo));

export function respuestaDe(dinero: DineroPorMes): Respuesta {
  const salvedades = salvedadesDe(dinero);
  const falta = dinero.primerMesEnQueFalta;
  if (falta) {
    return {
      // Sin ver todo el dinero no se puede asegurar que falte.
      tono: dinero.incompleto ? 'regular' : 'mal',
      titulo: `${dinero.incompleto ? 'Con lo que usted ve, falta' : 'Le falta'} dinero en ${formatearMes(falta.mes)}`,
      explicacion: `Ese mes termina con ${formatearMonto(falta.falta)} de menos.`,
      salvedades,
      mes: falta.mes,
    };
  }
  const bajo = masBajo(dinero);
  const dudosa = dinero.incompleto || sinPresupuesto(dinero);
  return {
    tono: dudosa ? 'regular' : 'bien',
    titulo: `Le alcanza hasta ${formatearMes(dinero.meses.at(-1)?.mes)}`,
    explicacion: `Lo menos que le queda es ${formatearMonto(bajo.termina)}, en ${formatearMes(bajo.mes)}.`,
    salvedades,
    mes: bajo.mes,
  };
}
