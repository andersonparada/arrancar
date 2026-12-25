/** Los primeros minutos del guion de la finca: la portada, el día de la cuadrilla y la planilla. Puro. */
import { CAPORAL_DE_LA_FINCA, DUENA_DE_LA_FINCA } from '../finca/datos.js';
import type { PlanDeLaFinca } from '../finca/plan.js';
import { cortadores } from './cuadrilla.js';
import type { CifrasDeLaFinca } from './finca-minutos.js';
import { fechaCorta, quetzales } from './formato.js';
import { menu } from './pantallas.js';
import { pasosDeLaCuadrilla } from './pasos-de-la-cuadrilla.js';
import type { Minuto } from './seccion.js';

function minutoDeLaCuadrilla({ cuadrilla }: CifrasDeLaFinca, { dia }: PlanDeLaFinca): Minuto {
  const { pasos, cifras } = pasosDeLaCuadrilla(cuadrilla, dia);
  return {
    ...{ minutos: '1–6', usuario: CAPORAL_DE_LA_FINCA, titulo: 'El día de la cuadrilla, en el celular' },
    pasos: [`Entre en el celular y abra el ${menu('cuadrilla')}. Se anota hoy, ${fechaCorta(dia)}.`, ...pasos],
    cifras,
  };
}

function minutoDeLaPlanilla({ nomina: { semana } }: CifrasDeLaFinca): Minuto {
  const base = { minutos: '7–10', usuario: DUENA_DE_LA_FINCA, titulo: 'El recibo y aprobar la planilla' };
  if (!semana) return { ...base, pasos: [`Abra el ${menu('planillas')}: no hay ninguna semana sin aprobar.`] };
  return {
    ...base,
    pasos: [
      `Abra el ${menu('planillas')} y toque la planilla ${semana.numero}-${semana.anio}, ordinaria, del ${fechaCorta(semana.desde)} al ${fechaCorta(semana.hasta)}.`,
      `Toque la pestaña «Recibos» y abra el de ${cortadores()[0]}.`,
      'Toque «Aprobar» y, en la ventana, «Aprobar planilla».',
    ],
    cifras: [
      `Semana sin aprobar: ${quetzales(semana.neto)} a pagar`,
      'Al aprobar, lo de esa semana en T-1 deja de estar estimado y pasa a «Costo registrado», con las cuotas y provisiones que calculó la planilla: por eso las cifras del tabaco cambian',
    ],
  };
}

export const minutosDeCampo = (cifras: CifrasDeLaFinca, plan: PlanDeLaFinca): Minuto[] => [
  {
    ...{ minutos: '0–1', usuario: DUENA_DE_LA_FINCA, titulo: 'La portada' },
    pasos: [
      'Entre a la aplicación con ese usuario y quédese en «Inicio». Si la sesión es de otro, salga y entre de nuevo.',
    ],
  },
  minutoDeLaCuadrilla(cifras, plan),
  minutoDeLaPlanilla(cifras),
];
