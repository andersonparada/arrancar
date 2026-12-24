/** Los minutos del guion de la finca, con sus cifras antes y después de lo que se hace en vivo. Puro. */
import { DUENA_DE_LA_FINCA } from '../finca/datos.js';
import type { PlanDeLaFinca } from '../finca/plan.js';
import { quedanEn, type Propuesta } from './cuadrilla.js';
import type * as leer from './finca-cifras.js';
import { minutosDeCampo } from './finca-minutos-de-campo.js';
import { minutosDeVentaYDinero } from './finca-minutos-de-dinero.js';
import { quetzales } from './formato.js';
import { menu } from './pantallas.js';
import type { Minuto } from './seccion.js';
import { lineasDeT1 } from './subida-de-t1.js';

export interface CifrasDeLaFinca {
  m1: leer.GananciaDeM1;
  t1: leer.CostoDeT1;
  nomina: leer.Nomina;
  dinero: leer.Dinero;
  cuadrilla: Propuesta;
}

function minutoDeM1({ m1, dinero }: CifrasDeLaFinca): Minuto {
  const porQuintal = (total: number) => quetzales(Math.round(total / m1.quintales));
  return {
    ...{ minutos: '9–13', usuario: DUENA_DE_LA_FINCA, titulo: 'Lo que dejó la milpa' },
    pasos: [
      `Abra el ${menu('ciclos')}, toque la siembra M-1 y luego «Ver rentabilidad».`,
      `Para lo que todavía le deben: ${menu('porCobrar')}.`,
    ],
    cifras: [
      `En la rentabilidad: costó ${quetzales(m1.costo)}, vendió ${quetzales(m1.venta)}, ganancia ${quetzales(m1.ganancia)}, antes del 5 % del IVA`,
      `Fueron ${m1.quintales} quintales (la pantalla pone el número sin la unidad)`,
      `Por quintal: costó ${porQuintal(m1.costo)} y se vendió a ${porQuintal(m1.venta)}. El costo sale en la tabla Rentabilidad por parcela, columna Costo por unidad cosechada (gestión); el precio de venta no sale: dígalo usted`,
      `En Por cobrar: de esa venta todavía le deben ${quetzales(dinero.porCobrar)}`,
    ],
  };
}

function minutoDeT1({ t1, cuadrilla }: CifrasDeLaFinca, { dia }: PlanDeLaFinca): Minuto {
  return {
    ...{ minutos: '13–14', usuario: DUENA_DE_LA_FINCA, titulo: 'Lo que lleva el tabaco' },
    pasos: [`Abra el ${menu('ciclos')}, toque la siembra T-1 y la pestaña «Costos» (abre en el resumen, sin montos).`],
    cifras: lineasDeT1({ t1, personas: quedanEn(cuadrilla, 'T-1'), dia }),
  };
}

export const minutosDeLaFinca = (cifras: CifrasDeLaFinca, plan: PlanDeLaFinca): Minuto[] => [
  ...minutosDeCampo(cifras, plan),
  minutoDeM1(cifras),
  minutoDeT1(cifras, plan),
  ...minutosDeVentaYDinero(cifras.dinero, plan),
];
