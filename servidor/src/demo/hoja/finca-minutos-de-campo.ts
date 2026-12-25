/** Los primeros minutos del guion de la finca: la portada, el día de la cuadrilla y la planilla. Puro. */
import { diaDeLaSemana, sumarDias } from '../../modulos/core/calendario/dominio/fecha-iso.js';
import { FIESTAS_DE_LA_FINCA, jornadaDe } from '../calendario.js';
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

/** Si de lunes a sábado de esa semana hay asueto, medio asueto o fiesta local: la planilla lo paga. */
export const traeAsueto = ({ desde }: { desde: string }): boolean =>
  Array.from({ length: 7 }, (_, i) => sumarDias(desde, i)).some(
    (fecha) => diaDeLaSemana(fecha) !== 0 && jornadaDe(fecha, FIESTAS_DE_LA_FINCA) !== 'completa',
  );

/** Hacia dónde cambian las cifras del tabaco al aprobar: el estimado no cuenta asuetos y sí reserva indemnización. */
const cambioAlAprobar = (semana: { desde: string }): string =>
  traeAsueto(semana)
    ? 'las cifras del tabaco suben, sobre todo porque la planilla paga el asueto y su séptimo, que el estimado no cuenta'
    : 'las cifras del tabaco bajan un poco, porque la planilla provisiona menos prestaciones que el estimado (no reserva indemnización)';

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
      `Al aprobar, lo de esa semana en T-1 deja de estar estimado y pasa a «Costo registrado»: ${cambioAlAprobar(semana)}`,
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
