import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { TotalesDeProvisiones } from '../../servicios/saldos-iniciales.api';

/** Un tipo de provisión y su total, listo para mostrar. */
export interface FilaDeTotal {
  clave: string;
  etiqueta: string;
  total: string;
}

/** Los totales sin saldos cargados: todo en cero. */
export const SIN_TOTALES: TotalesDeProvisiones = {
  saldos: 0,
  aguinaldo: '0.00',
  bono14: '0.00',
  vacaciones: '0.00',
  indemnizacion: '0.00',
  parcial: false,
};

/** Una fila por tipo de provisión, en el orden en que se comparan con el balance de apertura. */
export function filasDeTotales(totales: TotalesDeProvisiones): FilaDeTotal[] {
  return [
    { clave: 'aguinaldo', etiqueta: 'Provisión de aguinaldo', total: formatearMonto(totales.aguinaldo) },
    { clave: 'bono14', etiqueta: 'Provisión de Bono 14', total: formatearMonto(totales.bono14) },
    { clave: 'vacaciones', etiqueta: 'Provisión de vacaciones', total: formatearMonto(totales.vacaciones) },
    { clave: 'indemnizacion', etiqueta: 'Provisión de indemnización', total: formatearMonto(totales.indemnizacion) },
  ];
}

/** Lo que se le dice a quien ve los totales: de toda la empresa, o solo de lo que su acceso le muestra. */
export function alcanceDeLosTotales(totales: TotalesDeProvisiones): string {
  return totales.parcial
    ? `Total parcial: suma solo los ${totales.saldos} saldos de las localidades y grupos que usted ve; no es el total de la empresa.`
    : `Total de toda la empresa, ${totales.saldos} ${totales.saldos === 1 ? 'saldo' : 'saldos'}.`;
}
