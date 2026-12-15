import type { ComputoDeFiniquito, PrestacionDeFiniquito } from '../../dominio/calculo/finiquito/tipos.js';

/** El detalle de una prestación del finiquito como lo ve la pantalla: el dinero en texto con dos decimales. */
export interface ComputoDeFiniquitoDto {
  reciboId: string;
  prestacion: PrestacionDeFiniquito;
  periodoDePrestacion: string | null;
  computoDesde: string;
  computoHasta: string;
  diasComputados: string;
  ventanaDesde: string;
  ventanaHasta: string;
  metodo: ComputoDeFiniquito['metodo'];
  baseDeLaVentana: string;
  salarioUsado: string;
  salarioAlternativo: string | null;
  divisorAnual: number;
  diasDeDerecho: string | null;
  diasGozados: string | null;
  diasPendientesIniciales: string | null;
  calculado: string;
  yaPagado: string;
  /** La parte de lo ya pagado que salió de un concepto fijo de la condición (aguinaldo y Bono 14). */
  yaPagadoPorCondicion: string;
  monto: string;
  provisionado: string;
}

const DINERO_DEL_COMPUTO = [
  'baseDeLaVentana',
  'salarioUsado',
  'salarioAlternativo',
  'calculado',
  'yaPagado',
  'yaPagadoPorCondicion',
  'monto',
  'provisionado',
] as const;

type DineroDelComputo = (typeof DINERO_DEL_COMPUTO)[number];

/** El cómputo como lo ve quien no tiene `planilla.montos.ver`: el dinero sale en `null`; los días y las fechas, no. */
export type ComputoDeFiniquitoVisible = Omit<ComputoDeFiniquitoDto, DineroDelComputo> & {
  [campo in DineroDelComputo]: string | null;
};

/** El único lugar donde se decide qué cifras de un cómputo ve cada quien. */
export function proyectarMontosDeComputo(
  computo: ComputoDeFiniquitoDto,
  vista: { verMontos: boolean },
): ComputoDeFiniquitoVisible {
  if (vista.verMontos) return computo;
  const sinDinero: Partial<Record<DineroDelComputo, null>> = {};
  for (const campo of DINERO_DEL_COMPUTO) sinDinero[campo] = null;
  return { ...computo, ...sinDinero } as ComputoDeFiniquitoVisible;
}
