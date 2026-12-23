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

function textoDeSinRepartir(cuantas: number, bloquea: boolean): string {
  const inicio = `${cuantas} jornada(s) sin repartir:`;
  return bloquea
    ? `${inicio} repártalas y vuelva a calcular antes de aprobar.`
    : `${inicio} si aprueba, esas personas cobrarán en una planilla complementaria, y queda anotado que usted aprobó así.`;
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
