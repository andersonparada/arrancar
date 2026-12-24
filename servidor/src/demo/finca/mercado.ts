/** Los cortes de papaya, la cosecha y las ventas de maíz, sus cobros, los depósitos, el 5 % y el cierre de M-1. */
import { sumarDias } from '../../modulos/core/calendario/dominio/fecha-iso.js';
import { FIESTAS_DE_LA_FINCA, habil } from '../calendario.js';
import type { Hecho as HechoDeDemo } from '../comunes.js';
import { depositarElEfectivo } from '../depositos.js';
import { CIERRE_DE_M1, COBROS_DE_MAIZ, COSECHA_DE_MAIZ } from './datos.js';
import { cosechar } from './cosechas.js';
import type { Finca } from './finca.js';
import { pagarConNota } from './notas.js';
import type { PlanDeLaFinca } from './plan.js';
import { cobrar, vender } from './ventas.js';
import { cortesDe, ventaDeUnCorte, ventasDeMaiz, type VentaDeLaFinca } from './ventas-plan.js';

type Hecho = HechoDeDemo<Finca>;

const depositar = (fecha: string): Hecho => ({
  fecha,
  hacer: (finca) => depositarElEfectivo(finca.actores.oficina, { cuentaBancariaId: finca.cuentaBancariaId, fecha }),
});

/** El efectivo de una venta de contado se deposita dos días después. */
export const depositoDe = (fecha: string): string => habil(sumarDias(fecha, 2), FIESTAS_DE_LA_FINCA);

/** Cada corte se vende el mismo día; el dinero del último queda guardado. */
function papaya(plan: PlanDeLaFinca): Hecho[] {
  const cortes = cortesDe(plan);
  return cortes.flatMap((corte, i) => {
    const { fecha, cajas } = corte;
    const hechos: Hecho[] = [
      { fecha, hacer: (finca) => cosechar(finca, { fecha, lote: 'P-1', codigo: 'PAP', cantidad: cajas }) },
      { fecha, hacer: (finca) => vender(finca, ventaDeUnCorte(corte)) },
    ];
    return i === cortes.length - 1 ? hechos : [...hechos, depositar(depositoDe(fecha))];
  });
}

export function ventaConSuDeposito(venta: VentaDeLaFinca): Hecho[] {
  const venderla: Hecho = { fecha: venta.fecha, hacer: (finca) => vender(finca, venta) };
  return venta.condicion === 'contado' ? [venderla, depositar(depositoDe(venta.fecha))] : [venderla];
}

function maiz(plan: PlanDeLaFinca): Hecho[] {
  const fecha = plan.diaDe(COSECHA_DE_MAIZ.fecha);
  const cosecha: Hecho = {
    fecha,
    hacer: (finca) => cosechar(finca, { fecha, lote: 'M-1', codigo: 'MAIZ', cantidad: COSECHA_DE_MAIZ.quintales }),
  };
  const cobros: Hecho[] = COBROS_DE_MAIZ.map(({ comprador, monto, fecha }) => {
    const cuando = plan.diaDe(fecha);
    return { fecha: cuando, hacer: (finca) => cobrar(finca, { fecha: cuando, comprador, monto }) };
  });
  return [cosecha, ...ventasDeMaiz(plan).flatMap(ventaConSuDeposito), ...cobros];
}

function cierre(plan: PlanDeLaFinca): Hecho[] {
  const fecha = plan.diaDe(CIERRE_DE_M1);
  return [
    { fecha, hacer: (f) => f.actores.duena.post(`/api/cultivos/ciclos/${f.ciclos.get('M-1')}/cerrar`, { fecha }) },
  ];
}

/** El 5 % de lo vendido en un mes se paga el 14 del siguiente. El de diciembre vence en febrero: nunca se carga. */
export function impuestosPorPagar(plan: PlanDeLaFinca, ventas: VentaDeLaFinca[]): { fecha: string; monto: number }[] {
  const porMes = new Map<string, number>();
  for (const { fecha, total } of ventas) porMes.set(fecha.slice(0, 7), (porMes.get(fecha.slice(0, 7)) ?? 0) + total);
  return [...porMes]
    .filter(([mes]) => !mes.endsWith('-12'))
    .map(([mes, total]) => {
      const siguiente = sumarDias(`${mes}-28`, 4).slice(0, 7);
      return { fecha: habil(`${siguiente}-14`, FIESTAS_DE_LA_FINCA), monto: Math.round((total * 5) / 100) };
    })
    .filter(({ fecha }) => fecha <= plan.dia);
}

export function impuestos(plan: PlanDeLaFinca, ventas: VentaDeLaFinca[]): Hecho[] {
  return impuestosPorPagar(plan, ventas).map(({ fecha, monto }) => ({
    fecha,
    hacer: (finca) =>
      pagarConNota(finca, { fecha, monto, concepto: 'iva', referencia: '5 % de las ventas del mes anterior' }),
  }));
}

export const hechosDelMercado = (plan: PlanDeLaFinca): Hecho[] =>
  [...papaya(plan), ...maiz(plan), ...cierre(plan)].filter((hecho) => hecho.fecha <= plan.dia);
