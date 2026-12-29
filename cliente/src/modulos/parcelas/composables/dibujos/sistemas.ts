/** Qué decir de las tres lecturas de una tabla de coordenadas. Nada se elige solo. Sin Vue. */
import type { LecturaDeSistema, SistemaPlano } from '../../servicios/dibujos.api';
import { LEJOS_DEL_PUNTO_M, textoDeDistancia } from './figura-leida';

export const NOMBRES_DE_SISTEMA: Record<SistemaPlano, string> = {
  gtm: 'GTM',
  utm15: 'UTM zona 15',
  utm16: 'UTM zona 16',
};

export type SistemaEscrito = SistemaPlano | 'no-se';

/** En el orden del nombre. */
export const OPCIONES_DE_SISTEMA: { valor: SistemaEscrito; texto: string }[] = [
  { valor: 'gtm', texto: NOMBRES_DE_SISTEMA.gtm },
  { valor: 'no-se', texto: 'No sé cuál es' },
  { valor: 'utm15', texto: NOMBRES_DE_SISTEMA.utm15 },
  { valor: 'utm16', texto: NOMBRES_DE_SISTEMA.utm16 },
];

export interface Consejo {
  texto: string;
  /** Lo que se puede hacer con un toque. */
  accion: { tipo: 'voltear' } | { tipo: 'sistema'; sistema: SistemaPlano } | null;
}

const SIN_SISTEMA =
  'Estas coordenadas no caen en Guatemala con ningún sistema. Si son locales o NAD27, no las use: escriba el área del ' +
  'plano como medición y adjunte el PDF.';

const cerca = ({ figura }: LecturaDeSistema): boolean =>
  figura.geometria !== null && (figura.distanciaM ?? 0) <= LEJOS_DEL_PUNTO_M;

/** Otro sistema con el que el terreno sí queda donde está la parcela. */
function consejoDeOtroSistema(elegida: LecturaDeSistema, lecturas: LecturaDeSistema[]): Consejo | null {
  const otra = lecturas.find((l) => l !== elegida && cerca(l) && l.figura.distanciaM !== null);
  if (!otra) return null;
  const propio = NOMBRES_DE_SISTEMA[elegida.sistema];
  const distancia = elegida.figura.distanciaM;
  const donde =
    distancia === null ? `En ${propio} no sale un terreno.` : `En ${propio}: ${textoDeDistancia(distancia)}`;
  return {
    texto: `${donde} Quizá es ${NOMBRES_DE_SISTEMA[otra.sistema]}, no ${propio}.`,
    accion: { tipo: 'sistema', sistema: otra.sistema },
  };
}

export function consejoDe(lecturas: LecturaDeSistema[], sistema: SistemaEscrito): Consejo | null {
  if (lecturas.some(({ parecenInvertidas }) => parecenInvertidas) && !lecturas.some(cerca)) {
    return { texto: 'Parece que la X y la Y están invertidas.', accion: { tipo: 'voltear' } };
  }
  if (lecturas.every(({ fueraDelPais }) => fueraDelPais)) return { texto: SIN_SISTEMA, accion: null };
  const elegida = lecturas.find((l) => l.sistema === sistema);
  return elegida && !cerca(elegida) ? consejoDeOtroSistema(elegida, lecturas) : null;
}

/** Lo que tiene de malo una lectura, dicho para una tabla (sin hablar de latitud ni longitud). */
export function problemaDe({ sistema, figura, fueraDelPais }: LecturaDeSistema): string | null {
  return fueraDelPais ? `Con ${NOMBRES_DE_SISTEMA[sistema]} no cae en Guatemala.` : figura.problema;
}

/** La línea de cada opción cuando no se sabe el sistema. */
export const resumenDeLectura = (lectura: LecturaDeSistema): string =>
  problemaDe(lectura) ?? textoDeDistancia(lectura.figura.distanciaM);
