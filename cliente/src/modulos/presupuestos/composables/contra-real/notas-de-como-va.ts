import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { aCentavos, sumar } from '../presupuestos/montos';
import type { ContraReal, FilaDelReporte, MontoDeUnAnio, SeccionDelReporte } from '../../servicios/contra-real.api';
import type { MedidaDeRubro } from '../../servicios/rubros.api';
import type { Palabras } from './textos-de-como-va';

const hay = (monto: string) => aCentavos(monto) !== 0;

const delAnio = (que: string, { anio, monto, sumaEnElTotal }: MontoDeUnAnio) =>
  sumaEnElTotal
    ? `Incluye ${que} ${anio}: ${formatearMonto(monto)}.`
    : `${que} ${anio}: ${formatearMonto(monto)}. Es del año entero y aquí no se resta.`;

const sinContabilizar = (monto: string) =>
  hay(monto) ? [`Ya se restaron ${formatearMonto(monto)} en facturas sin contabilizar.`] : [];

/** En un solo mes no se sabe cuánto de lo no contabilizado es suyo: se avisa para que no se dé por disponible. */
export const notasDelMes = (filas: readonly { facturadoSinContabilizar: string }[]): string[] =>
  hay(sumar(filas.map((f) => f.facturadoSinContabilizar)))
    ? ['Hay facturas sin contabilizar que aquí no se restan: véalas en «Todo el presupuesto».']
    : [];

export function notasDeFila(fila: FilaDelReporte, { hecho }: Palabras): string[] {
  const aprobado =
    aCentavos(fila.original) !== aCentavos(fila.vigente)
      ? [`Al aprobar eran ${formatearMonto(fila.original)}; con los cambios, ${formatearMonto(fila.vigente)}.`]
      : [];
  if (fila.real === null) return aprobado;
  return [
    ...aprobado,
    ...sinContabilizar(fila.facturadoSinContabilizar),
    ...fila.ajustes.map((a) => delAnio(`${hecho.toLowerCase()} en ajustes de cierre`, a)),
    ...fila.traidoAlIniciar.map((t) => delAnio(`${hecho.toLowerCase()} traído al iniciar`, t)),
  ];
}

const notaDeAnteriores = (mide: MedidaDeRubro, anteriores: ContraReal['notasDeComprasAnteriores']) => {
  const monto = mide === 'gasto' || mide === 'compra' || mide === 'inversion' ? anteriores[mide] : '0';
  return hay(monto)
    ? [`Notas de crédito de compras anteriores: ${formatearMonto(monto)}. No liberan presupuesto.`]
    : [];
};

/** Lo que hay que saber del total de una sección. */
export function notasDeSeccion(
  { mide, rubros, sinRubro }: SeccionDelReporte,
  anteriores: ContraReal['notasDeComprasAnteriores'],
): string[] {
  const comparables = rubros.filter((f) => f.motivoSinComparar === null);
  const conPendiente = [...comparables, ...(sinRubro ? [sinRubro] : [])];
  const pendiente = sumar(conPendiente.map((f) => f.facturadoSinContabilizar));
  const aparte = sumar(rubros.filter((f) => f.motivoSinComparar !== null).map((f) => f.vigente));
  const suelto = sinRubro?.real ?? '0';
  return [
    ...(hay(suelto) ? [`Incluye ${formatearMonto(suelto)} sin rubro.`] : []),
    ...sinContabilizar(pendiente),
    ...(hay(aparte) ? [`Aparte hay ${formatearMonto(aparte)} presupuestados que no se comparan.`] : []),
    ...notaDeAnteriores(mide, anteriores),
  ];
}
