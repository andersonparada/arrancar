/**
 * S-1, la milpa para picar (lo primero que se recorta): sus insumos y máquinas se compran en su fecha, se cosecha
 * recién picada y se vende a un ganadero, sin fermentar y sin merma.
 */
import type { Hecho as HechoDeDemo } from '../comunes.js';
import { comprarInsumos, comprarServicio, pagar } from './compras.js';
import { PRECIOS, type Renglon } from './datos.js';
import { cosechar } from './cosechas.js';
import type { Finca } from './finca.js';
import { aplicarInsumos } from './labores.js';
import { ventaConSuDeposito } from './mercado.js';
import type { PlanDeLaFinca } from './plan.js';
import type { VentaDeLaFinca } from './ventas-plan.js';

type Hecho = HechoDeDemo<Finca>;

export const TONELADAS_DE_S1 = 60;
export const FECHA_DE_CORTE_DE_S1 = '2026-10-16';

export const INSUMOS_DE_S1: readonly Renglon[] = [
  ['SEM', 3, 62_500],
  ['F15', 9, 31_000],
  ['URE', 6, 29_500],
  ['HER', 6, 5_500],
  ['INS', 3, 12_000],
];
export const SERVICIOS_DE_S1 = { mecanizacion: 180_000, picadora: 270_000 } as const;

export const ventaDeSilo = (plan: PlanDeLaFinca): VentaDeLaFinca => ({
  ...{ fecha: plan.diaDe(FECHA_DE_CORTE_DE_S1), codigo: 'SILO', cantidad: TONELADAS_DE_S1 },
  ...{ total: TONELADAS_DE_S1 * PRECIOS.silo, comprador: 'ganadero', condicion: 'contado' },
});

function siembra(plan: PlanDeLaFinca): Hecho {
  const fecha = plan.diaDe('2026-07-20');
  return {
    fecha,
    hacer: async (finca) => {
      const proveedor = finca.proveedores.agroservicio;
      await comprarInsumos(finca, { proveedor, fecha, numero: 'S1-1', renglones: INSUMOS_DE_S1 });
      await aplicarInsumos(finca, { fecha, lote: 'S-1', rubro: 'Siembra', renglones: INSUMOS_DE_S1 });
      await pagar(finca, { proveedor, fecha });
    },
  };
}

interface Maquina {
  /** Fecha de referencia. */
  cuando: string;
  numero: string;
  descripcion: string;
  rubro: string;
  monto: number;
}

function maquina(plan: PlanDeLaFinca, { cuando, numero, descripcion, rubro, monto }: Maquina): Hecho {
  const fecha = plan.diaDe(cuando);
  return {
    fecha,
    hacer: async (finca) => {
      const proveedor = finca.proveedores.maquinaria;
      const reparto = [['S-1', monto] as ['S-1', number]];
      await comprarServicio(finca, { proveedor, fecha, numero, descripcion, rubro, reparto });
      await pagar(finca, { proveedor, fecha });
    },
  };
}

export function hechosDeS1(plan: PlanDeLaFinca): Hecho[] {
  const corte = plan.diaDe(FECHA_DE_CORTE_DE_S1);
  const tierra = { cuando: '2026-07-17', numero: 'MQ-5', descripcion: 'Preparación de tierra de S-1' };
  const picado = { cuando: FECHA_DE_CORTE_DE_S1, numero: 'MQ-6', descripcion: 'Picadora con tractor y operador' };
  const cosecha: Hecho = {
    fecha: corte,
    hacer: (f) => cosechar(f, { fecha: corte, lote: 'S-1', codigo: 'SILO', cantidad: TONELADAS_DE_S1 }),
  };
  return [
    siembra(plan),
    maquina(plan, { ...tierra, rubro: 'Preparación de tierra', monto: SERVICIOS_DE_S1.mecanizacion }),
    maquina(plan, { ...picado, rubro: 'Cosecha', monto: SERVICIOS_DE_S1.picadora }),
    cosecha,
    ...ventaConSuDeposito(ventaDeSilo(plan)),
  ].filter((hecho) => hecho.fecha <= plan.dia);
}
