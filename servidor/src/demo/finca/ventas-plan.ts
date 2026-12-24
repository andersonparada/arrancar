/** Las ventas de la finca con su fecha ya corrida: de ellas salen los cortes, los cobros y el 5 % de cada mes. */
import { cortesDePapaya } from '../calendario.js';
import {
  CAJAS_DE_LOS_PRIMEROS_CORTES,
  CAJAS_DE_UN_CORTE,
  PRECIOS,
  VENTAS_DE_MAIZ,
  type CompradorDeLaFinca,
} from './datos.js';
import type { PlanDeLaFinca } from './plan.js';

export interface VentaDeLaFinca {
  fecha: string;
  codigo: 'MAIZ' | 'SILO' | 'PAP';
  cantidad: number;
  total: number;
  comprador: CompradorDeLaFinca['clave'];
  condicion: 'contado' | 'credito';
}

export interface CorteDePapaya {
  fecha: string;
  cajas: number;
}

export const cortesDe = (plan: PlanDeLaFinca): CorteDePapaya[] =>
  cortesDePapaya(plan.calendario).map((fecha, i) => ({
    fecha,
    cajas: CAJAS_DE_LOS_PRIMEROS_CORTES[i] ?? CAJAS_DE_UN_CORTE,
  }));

/** La papaya se vende el mismo día que se corta. */
export const ventaDeUnCorte = ({ fecha, cajas }: CorteDePapaya): VentaDeLaFinca => ({
  ...{ fecha, codigo: 'PAP', cantidad: cajas, total: cajas * PRECIOS.papaya },
  ...{ comprador: 'coyote', condicion: 'contado' },
});

export const ventasDeMaiz = (plan: PlanDeLaFinca): VentaDeLaFinca[] =>
  VENTAS_DE_MAIZ.map(({ fecha, comprador, quintales, condicion }) => ({
    ...{ fecha: plan.diaDe(fecha), codigo: 'MAIZ', cantidad: quintales, total: quintales * PRECIOS.maiz },
    ...{ comprador, condicion },
  }));
