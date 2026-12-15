import type { Columna } from '../../core/intercambio/aplicacion/columnas.js';
import type { TotalesDeProvisionesDto } from '../aplicacion/dto/saldo-inicial.dto.js';

/** Una fila del Excel del cuadre: un tipo de provisión y su total. */
export interface FilaDeTotalDeProvision {
  provision: string;
  total: string;
  alcance: string;
}

/** Una fila por tipo de provisión; cada una dice si el total es de toda la empresa o solo de lo que el usuario ve. */
export function aFilasDeTotales({ saldos, parcial, ...totales }: TotalesDeProvisionesDto): FilaDeTotalDeProvision[] {
  const alcance = parcial
    ? `Parcial: solo los ${saldos} saldos de las localidades y grupos que usted ve`
    : `Toda la empresa (${saldos} saldos)`;
  return [
    { provision: 'Provisión de aguinaldo', total: totales.aguinaldo, alcance },
    { provision: 'Provisión de Bono 14', total: totales.bono14, alcance },
    { provision: 'Provisión de vacaciones', total: totales.vacaciones, alcance },
    { provision: 'Provisión de indemnización', total: totales.indemnizacion, alcance },
  ];
}

/** Las columnas del Excel del cuadre propio de Planilla: solo se exporta, nunca se importa. */
export const columnasDeTotalesDeSaldos: Columna[] = [
  { clave: 'provision', titulo: 'Provisión', requerido: true, tipo: 'texto' },
  { clave: 'total', titulo: 'Total al corte', requerido: true, tipo: 'decimal' },
  { clave: 'alcance', titulo: 'Alcance', requerido: true, tipo: 'texto' },
];
