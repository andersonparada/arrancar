/**
 * S-1, la milpa para picar (lo primero que se recorta): se cosecha recién picada y se vende a un ganadero, sin
 * fermentar y sin merma. Sus insumos y máquinas van con las demás compras.
 */
import type { Hecho as HechoDeDemo } from '../comunes.js';
import { FECHA_DE_CORTE_DE_S1, PRECIOS, TONELADAS_DE_S1 } from './datos.js';
import { cosechar } from './cosechas.js';
import type { Finca } from './finca.js';
import { ventaConSuDeposito } from './mercado.js';
import type { PlanDeLaFinca } from './plan.js';
import type { VentaDeLaFinca } from './ventas-plan.js';

type Hecho = HechoDeDemo<Finca>;

export const ventaDeSilo = (plan: PlanDeLaFinca): VentaDeLaFinca => ({
  ...{ fecha: plan.diaDe(FECHA_DE_CORTE_DE_S1), codigo: 'SILO', cantidad: TONELADAS_DE_S1 },
  ...{ total: TONELADAS_DE_S1 * PRECIOS.silo, comprador: 'ganadero', condicion: 'contado' },
});

export function hechosDeS1(plan: PlanDeLaFinca): Hecho[] {
  const corte = plan.diaDe(FECHA_DE_CORTE_DE_S1);
  const cosecha: Hecho = {
    fecha: corte,
    hacer: (f) => cosechar(f, { fecha: corte, lote: 'S-1', codigo: 'SILO', cantidad: TONELADAS_DE_S1 }),
  };
  return [cosecha, ...ventaConSuDeposito(ventaDeSilo(plan))].filter((hecho) => hecho.fecha <= plan.dia);
}
