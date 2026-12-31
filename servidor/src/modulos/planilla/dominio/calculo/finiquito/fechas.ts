import { diasDelPeriodo, sumarDias, type Periodo } from '../../periodos-de-planilla.js';
import { CERO, fraccion, sumar, type Fraccion } from '../fraccion.js';

const partes = (fecha: string): [number, number, number] => {
  const [anio = 0, mes = 1, dia = 1] = fecha.split('-').map(Number);
  return [anio, mes, dia];
};

const aTexto = (anio: number, mes: number, dia: number): string =>
  `${String(anio).padStart(4, '0')}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;

/** Los días de un mes comercial. */
const DIAS_DEL_MES_COMERCIAL = 30;

const ultimoDia = (anio: number, mes: number): number => new Date(Date.UTC(anio, mes, 0)).getUTCDate();

/** Cuántos días tiene el mes de la fecha. */
export function diasDelMesDe(fecha: string): number {
  const [anio, mes] = partes(fecha);
  return ultimoDia(anio, mes);
}

/** La fecha `meses` meses después (o antes, si es negativo); si el día no existe en el mes de llegada, cae su último día. */
export function sumarMeses(fecha: string, meses: number): string {
  const [anio, mes, dia] = partes(fecha);
  const indice = anio * 12 + (mes - 1) + meses;
  const anioNuevo = Math.floor(indice / 12);
  const mesNuevo = (indice % 12) + 1;
  return aTexto(anioNuevo, mesNuevo, Math.min(dia, ultimoDia(anioNuevo, mesNuevo)));
}

/** El último aniversario de `inicio` que no pasa de `fecha` (el mismo `inicio` si todavía no cumple un año). */
export function ultimoAniversario(inicio: string, fecha: string): string {
  const [anioDeInicio] = partes(inicio);
  const [anioDeLaFecha] = partes(fecha);
  const candidato = sumarMeses(inicio, (anioDeLaFecha - anioDeInicio) * 12);
  return candidato > fecha ? sumarMeses(inicio, (anioDeLaFecha - anioDeInicio - 1) * 12) : candidato;
}

/** Cuántos días calendario tiene el rango, con ambos extremos incluidos; cero si termina antes de empezar. */
export function diasDelRango(rango: Periodo): number {
  return rango.hasta < rango.desde ? 0 : diasDelPeriodo(rango);
}

/**
 * El primer día de los `meses` meses que terminan en `fin`: de fecha a fecha, esos meses antes más un día. Si `fin` cierra
 * su mes (28, 29, 30 o 31) son meses calendario completos: con fin el 30 de junio, tres meses empiezan el 1 de abril y no
 * el 31 de marzo.
 */
export function inicioDeLosMesesQueTerminanEn(fin: string, meses: number): string {
  const [anio, mes, dia] = partes(fin);
  if (dia !== ultimoDia(anio, mes)) return sumarDias(sumarMeses(fin, -meses), 1);
  return sumarMeses(aTexto(anio, mes, 1), 1 - meses);
}

/**
 * Cuántos meses tiene el rango, contados hacia atrás desde su fecha de fin por meses aniversario (CT art. 134; de fecha a
 * fecha, LOJ art. 45): con fin el 15 de marzo, el mes es del 16 de febrero al 15 de marzo. Cada mes completo cuenta uno y
 * el que queda incompleto en el borde de la antigüedad, sus días ÷ 30 con tope de uno (§26.7).
 */
export function mesesDelRango(rango: Periodo): Fraccion {
  let meses = CERO;
  for (let fin = rango.hasta; fin >= rango.desde;) {
    const inicio = inicioDeLosMesesQueTerminanEn(fin, 1);
    if (inicio < rango.desde) {
      const dias = Math.min(diasDelRango({ desde: rango.desde, hasta: fin }), DIAS_DEL_MES_COMERCIAL);
      return sumar(meses, fraccion(dias, DIAS_DEL_MES_COMERCIAL));
    }
    meses = sumar(meses, fraccion(1));
    fin = sumarDias(inicio, -1);
  }
  return meses;
}

/** La parte común de dos rangos, o `null` si no se tocan. */
export function interseccion(a: Periodo, b: Periodo): Periodo | null {
  const desde = a.desde > b.desde ? a.desde : b.desde;
  const hasta = a.hasta < b.hasta ? a.hasta : b.hasta;
  return desde > hasta ? null : { desde, hasta };
}

/** El primer día del período de aguinaldo (1 de diciembre) o de Bono 14 (1 de julio) que ya empezó en `fecha`. */
export function inicioDelPeriodoDeLaPrestacion(prestacion: 'aguinaldo' | 'bono_14', fecha: string): string {
  const [anio, mes] = partes(fecha);
  const mesDeInicio = prestacion === 'aguinaldo' ? 12 : 7;
  return mes >= mesDeInicio ? aTexto(anio, mesDeInicio, 1) : aTexto(anio - 1, mesDeInicio, 1);
}

/** El último día del período que empieza en `inicio`: un año después menos un día. */
export function finDelPeriodoDeLaPrestacion(inicio: string): string {
  return sumarDias(sumarMeses(inicio, 12), -1);
}

/**
 * La ventana en que se paga el período inmediato anterior de la prestación: el aguinaldo, del 1 de diciembre al 31 de
 * enero; el Bono 14, del 1 al 15 de julio. `enCurso` es el inicio del período en curso.
 */
export function ventanaDePagoDelAnterior(prestacion: 'aguinaldo' | 'bono_14', enCurso: string): Periodo {
  const hasta = prestacion === 'aguinaldo' ? sumarDias(sumarMeses(enCurso, 2), -1) : sumarDias(enCurso, 14);
  return { desde: enCurso, hasta };
}
