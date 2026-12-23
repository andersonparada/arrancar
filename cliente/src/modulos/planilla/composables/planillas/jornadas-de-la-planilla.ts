import type { JornadaPendiente, JornadasDeLaPlanilla } from '../../servicios/planillas.api';

export const TEXTOS_DE_PENDIENTE: Record<JornadaPendiente['pendiente'], string> = {
  sin_repartir: 'Sin repartir',
  sin_repartir_anterior: 'Sin repartir, de antes del período',
  sin_calcular: 'Repartida después del cálculo: vuelva a calcular',
};

export const cuantasPendientes = (datos: JornadasDeLaPlanilla | null): number =>
  datos ? datos.jornadas.length + datos.fueraDeSuAlcance : 0;

const de = (datos: JornadasDeLaPlanilla, tipo: JornadaPendiente['pendiente']) =>
  datos.jornadas.filter((j) => j.pendiente === tipo).length;

/**
 * Si de lo que se ve hay algo que el servidor va a rechazar al aprobar: un reparto que el cálculo no tomó, o jornadas
 * del período sin repartir cuando la empresa bloquea. Las que no se ven las revisa el servidor.
 */
export const detieneLaAprobacion = (datos: JornadasDeLaPlanilla | null): boolean =>
  datos !== null &&
  (de(datos, 'sin_calcular') > 0 || (datos.alAprobar === 'bloquear' && de(datos, 'sin_repartir') > 0));

export interface AvisoAlAprobar {
  texto: string;
  detiene: boolean;
}

const NO_COBRAN = {
  bloquear:
    'Estas personas trabajaron y todavía no tienen pago. La planilla no se aprueba hasta repartir sus jornadas y volver a calcular.',
  avisar:
    'Estas personas trabajaron y no cobrarán en esta planilla. Repártalas y páguelas en una complementaria dentro del plazo de pago.',
};

/** Qué pasa con quienes no se han repartido, según deje o no aprobar la empresa. */
export const textoDeLasQueNoCobran = (alAprobar: JornadasDeLaPlanilla['alAprobar']): string => NO_COBRAN[alAprobar];

const SIN_IDENTIFICAR =
  'Si no sabe quién es una de las personas, corrija la jornada dejando solo a las que sí identifica y anote otra jornada con las que faltan; no baje la cuenta sin anotar a las demás.';

/** Qué hacer con una persona que no se logra identificar, según deje o no aprobar la empresa. */
export const consejoDeSinIdentificar = (alAprobar: JornadasDeLaPlanilla['alAprobar']): string =>
  alAprobar === 'bloquear' ? SIN_IDENTIFICAR : `${SIN_IDENTIFICAR} Si aprueba así, explique en el motivo lo que falta.`;

/** Las del período que se quedan sin pagar si se aprueba. */
export const quedanSinCobrar = (datos: JornadasDeLaPlanilla): JornadaPendiente[] =>
  datos.jornadas.filter((j) => j.pendiente === 'sin_repartir');

function textoDeSinRepartir(cuantas: number, bloquea: boolean): string {
  const inicio = `${cuantas} jornada(s) sin repartir:`;
  return bloquea
    ? `${inicio} repártalas y vuelva a calcular antes de aprobar.`
    : `${inicio} para aprobar así escriba por qué; queda anotado a su nombre.`;
}

/** Lo que quien aprueba debe saber de las cuadrillas, diciendo cómo resolverlo. */
export function avisosAlAprobar(datos: JornadasDeLaPlanilla): AvisoAlAprobar[] {
  const bloquea = datos.alAprobar === 'bloquear';
  const posibles: [number, boolean, (n: number) => string][] = [
    [de(datos, 'sin_calcular'), true, (n) => `${n} reparto(s) no están en el cálculo: vuelva a calcular la planilla.`],
    [de(datos, 'sin_repartir'), bloquea, (n) => textoDeSinRepartir(n, bloquea)],
    [
      de(datos, 'sin_repartir_anterior'),
      false,
      (n) => `${n} jornada(s) de antes del período siguen sin repartir: págueselas en una complementaria.`,
    ],
    [
      datos.fueraDeSuAlcance,
      false,
      (n) => `Hay ${n} jornada(s) pendiente(s) de localidades que usted no ve: avise a quien las reparte.`,
    ],
  ];
  return posibles
    .filter(([cuantas]) => cuantas > 0)
    .map(([cuantas, detiene, texto]) => ({ texto: texto(cuantas), detiene }));
}
