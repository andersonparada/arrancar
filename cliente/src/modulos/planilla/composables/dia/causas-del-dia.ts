import type { CausaDelDiaIncompleto } from '../../servicios/dias-de-cuadrilla.tipos';

/** Las respuestas a «¿por qué no fue el día entero?» (§6.4). El sábado, primero la jornada normal de la finca. */
export type CausasParaElegir = Record<CausaDelDiaIncompleto, string>;

const SIEMPRE = { lluvia: 'Llovió', empresa: 'Faltó material o lo mandó la empresa' };

const SABADO = 6;

/** De `AAAA-MM-DD`, sin que la zona horaria corra el día. */
export function esSabado(fecha: string): boolean {
  const [anio, mes, dia] = fecha.split('-').map(Number);
  return new Date(anio!, mes! - 1, dia!).getDay() === SABADO;
}

const causas = (conSabado: boolean, seFue: string): CausasParaElegir =>
  ({
    ...(conSabado && { horario_normal: 'Así es nuestro sábado' }),
    acordado: seFue,
    ...SIEMPRE,
  }) as CausasParaElegir;

export const causasParaTodos = (fecha: string, conSabado = esSabado(fecha)): CausasParaElegir =>
  causas(conSabado, 'Ellos pidieron salir antes');

export const causasDeUnaPersona = (fecha: string, conSabado = esSabado(fecha)): CausasParaElegir =>
  causas(conSabado, 'Se fue antes');

export const NOTA_DEL_SABADO = '«Así es nuestro sábado» cuenta el día completo.';
