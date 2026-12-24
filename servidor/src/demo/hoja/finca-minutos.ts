/** Los minutos del guion de la finca, con sus cifras antes y después de lo que se hace en vivo. Puro. */
import { CAPORAL_DE_LA_FINCA, DUENA_DE_LA_FINCA, OFICINA_DE_LA_FINCA } from '../finca/datos.js';
import type { PlanDeLaFinca } from '../finca/plan.js';
import { lineasDeLaCuadrilla, quedanEn, type Propuesta } from './cuadrilla.js';
import type * as leer from './finca-cifras.js';
import { fechaCorta, quetzales } from './formato.js';
import { ELEGIR_MOTIVO } from './motivo.js';
import type { Minuto } from './seccion.js';
import { lineasDeT1 } from './subida-de-t1.js';

export interface CifrasDeLaFinca {
  m1: leer.GananciaDeM1;
  t1: leer.CostoDeT1;
  nomina: leer.Nomina;
  dinero: leer.Dinero;
  cuadrilla: Propuesta;
}

function minutosDeCampo(cifras: CifrasDeLaFinca, plan: PlanDeLaFinca): Minuto[] {
  const { nomina } = cifras;
  const semana = nomina.semana
    ? `Semana del ${fechaCorta(nomina.semana.desde)} al ${fechaCorta(nomina.semana.hasta)}, sin aprobar: ${quetzales(nomina.semana.neto)} a pagar`
    : 'No hay ninguna semana sin aprobar';
  return [
    { minutos: '0–1', usuario: DUENA_DE_LA_FINCA, abrir: 'Inicio' },
    {
      ...{ minutos: '1–6', usuario: CAPORAL_DE_LA_FINCA },
      abrir: `El día de la cuadrilla (en el celular): se anota hoy, ${fechaCorta(plan.dia)}`,
      cifras: lineasDeLaCuadrilla(cifras.cuadrilla, plan.dia),
    },
    { minutos: '6–9', usuario: DUENA_DE_LA_FINCA, abrir: 'Planillas: recibo y aprobar', cifras: [semana] },
  ];
}

function minutosDeSiembras(cifras: CifrasDeLaFinca, plan: PlanDeLaFinca): Minuto[] {
  const { m1, dinero, t1, cuadrilla } = cifras;
  const porQuintal = (total: number) => quetzales(Math.round(total / m1.quintales));
  return [
    {
      ...{ minutos: '9–13', usuario: DUENA_DE_LA_FINCA, abrir: 'Ciclos, M-1, «Ver rentabilidad»' },
      cifras: [
        `Costó ${quetzales(m1.costo)}, ${porQuintal(m1.costo)} el quintal`,
        `Vendió ${m1.quintales} quintales en ${quetzales(m1.venta)}, a ${porQuintal(m1.venta)} cada uno`,
        `Ganancia ${quetzales(m1.ganancia)}, antes del 5 % del IVA`,
        `De esa venta todavía le deben ${quetzales(dinero.porCobrar)}`,
      ],
    },
    {
      ...{ minutos: '13–14', usuario: DUENA_DE_LA_FINCA, abrir: 'Ciclos, T-1' },
      cifras: lineasDeT1({ t1, personas: quedanEn(cuadrilla, 'T-1'), dia: plan.dia }),
    },
  ];
}

function minutosDeDinero({ dinero }: CifrasDeLaFinca, plan: PlanDeLaFinca): Minuto[] {
  const { cajas, monto } = dinero.ventaEnVivo;
  return [
    {
      ...{ minutos: '14–17', usuario: OFICINA_DE_LA_FINCA },
      abrir: `Campo, Cosecha (primero: ${cajas} cajas en P-1, «Conteo»), venta de contado a un coyote y Por cobrar. ${ELEGIR_MOTIVO}`,
      cifras: [`${cajas} cajas: ${quetzales(monto)}`, `Saldo por cobrar ${quetzales(dinero.porCobrar)}`],
    },
    {
      ...{
        minutos: '17–18',
        usuario: DUENA_DE_LA_FINCA,
        abrir: 'Bancos; después Cuentas por pagar, Reportes, «Saldos por proveedor»',
      },
      cifras: [
        `Dinero guardado ${quetzales(dinero.guardado)}; después de la venta en vivo, ${quetzales(dinero.guardado + monto)}`,
        `Banco al ${fechaCorta(plan.dia)}: ${quetzales(dinero.banco)} (la venta en vivo no lo mueve)`,
        `Saldos por proveedor: Por pagar ${quetzales(dinero.porPagar)}`,
      ],
    },
  ];
}

export const minutosDeLaFinca = (cifras: CifrasDeLaFinca, plan: PlanDeLaFinca): Minuto[] => [
  ...minutosDeCampo(cifras, plan),
  ...minutosDeSiembras(cifras, plan),
  ...minutosDeDinero(cifras, plan),
];
