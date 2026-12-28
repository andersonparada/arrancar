import type { RouteLocationRaw } from 'vue-router';
import { numeroConAnio } from '@/modulos/core/utilidades/numero-con-anio';
import type { PasoParaAnular } from '../../servicios/vacaciones.api';
import { nombreDelTipoDePlanilla } from '../planillas/detalles-de-planilla';

export interface PasoEscrito {
  texto: string;
  enlace: { texto: string; ruta: RouteLocationRaw } | null;
}

function nombreDe(planilla: PasoParaAnular['planilla']): string {
  const { numero, anio, tipo } = planilla;
  const cual = anio === null ? `número ${numero}` : numeroConAnio(numero, anio);
  const clase = tipo ? ` (${nombreDelTipoDePlanilla(tipo).toLowerCase()})` : '';
  return `la planilla ${cual}${clase}`;
}

const TEXTOS: Record<PasoParaAnular['accion'], (planilla: string) => string> = {
  descartar_planilla: (planilla) =>
    `Descarte ${planilla}, sin aprobar, con el botón «Descartar»: mientras exista, la ordinaria no se anula.`,
  anular_pagos: (planilla) => `Anule los pagos de ${planilla}, en su pestaña «Pagos».`,
  anular_planilla: (planilla) => `Anule ${planilla} con el botón «Anular».`,
  volver_a_borrador: (planilla) => `En ${planilla}, use «Volver a borrador».`,
};

/** Del finiquito se dice por qué estorba: no es obvio que unas vacaciones dependan de él. */
const porQue = ({ accion, planilla }: PasoParaAnular): string =>
  accion === 'anular_planilla' && planilla.tipo === 'finiquito' ? ' Ya restó estos días.' : '';

function enlaceDe({ accion, planilla }: PasoParaAnular): PasoEscrito['enlace'] {
  if (!planilla.id) return null;
  const pestana = accion === 'anular_pagos' ? { query: { pestana: 'pagos' } } : {};
  const ruta = { name: 'planilla.planillas.ficha', params: { planillaId: planilla.id }, ...pestana };
  return { texto: accion === 'anular_pagos' ? 'Abrir sus pagos' : 'Abrir la planilla', ruta };
}

/** Los pasos del servidor en palabras, con su enlace si quien mira puede abrir planillas; el último es anular. */
export function pasosEscritos(pasos: PasoParaAnular[], puedeAbrir: boolean): PasoEscrito[] {
  const escritos = pasos.map((paso) => ({
    texto: TEXTOS[paso.accion](nombreDe(paso.planilla)) + porQue(paso),
    enlace: puedeAbrir ? enlaceDe(paso) : null,
  }));
  return [...escritos, { texto: 'Vuelva aquí y use «Anular» en estas vacaciones.', enlace: null }];
}

/** Lo que queda por hacer después, si algún paso devuelve una planilla a borrador. */
export function notaDeLosPasos(pasos: PasoParaAnular[]): string {
  if (!pasos.some(({ accion }) => accion === 'volver_a_borrador')) return '';
  return 'Al terminar, vuelva a calcular las planillas que devolvió a borrador. La de vacaciones que quede sin recibos, descártela.';
}
