import type { ContextoDeCalculo } from './contexto.js';
import type { DiasDelTramo } from './dias.js';
import { deCentavosEnteros } from './dinero.js';
import { minimoDeLaFecha } from './dia-por-completar.js';
import { aEntero, entre, fraccion, por, sumaDe, type Fraccion } from './fraccion.js';
import { proporcionDeLaJornada } from './jornada-parcial.js';
import { salarioYEspecie, totalParaElMinimo, type LineaParaElMinimo } from './salario-por-jornada.js';
import type { LineaCalculada } from './salida.js';

const paraElMinimo = (linea: LineaCalculada): LineaParaElMinimo => ({
  ...linea,
  cuentaParaMinimo: linea.afectaciones.cuentaParaMinimo,
});
/**
 * El mínimo por día del último tramo. A quien cobra por mes o quincena se le compara con el mensual publicado, repartido
 * entre los días del mes (30 o los reales); a los demás, con el diario. `null` si no se sabe.
 */
function minimoPorDia(dias: readonly DiasDelTramo[], contexto: ContextoDeCalculo): Fraccion | null {
  const { minimoDiario, minimoMensual } = contexto.entrada;
  const ultimo = dias[dias.length - 1];
  const unidad = ultimo?.esJornalero === false ? ultimo.tramo.condicion.unidadDelSalario : null;
  if (unidad !== 'mes' && unidad !== 'quincena') {
    return minimoDiario === null ? null : deCentavosEnteros(minimoDiario);
  }
  const delMes = unidad === 'mes' ? contexto.convencion.divisorMensual : 30;
  return minimoMensual === null ? null : entre(deCentavosEnteros(minimoMensual), fraccion(delMes));
}

/** El mínimo por día, proporcional a las horas de la jornada parcial del último tramo. */
function minimoDeLaJornada(dias: readonly DiasDelTramo[], contexto: ContextoDeCalculo): Fraccion | null {
  const completo = minimoPorDia(dias, contexto);
  return completo === null ? null : por(completo, proporcionDeLaJornada(dias[dias.length - 1]?.tramo.condicion));
}

/**
 * Lo que exige el mínimo a un jornalero, cada día con el mínimo de SU fecha (una semana que cruza el año usa los dos);
 * `null` si algún día no lo trae y hay que comparar con el de la planilla.
 */
function exigidoPorFecha(contexto: ContextoDeCalculo, dias: readonly DiasDelTramo[]): number | null {
  const { novedades, yaPagado } = contexto.entrada;
  const todas = [...novedades, ...yaPagado.novedades];
  if (dias.some((tramo) => !tramo.esJornalero)) return null;
  let exigido = 0;
  for (const { tramo, porFecha } of dias) {
    for (const [fecha, cuenta] of porFecha) {
      const minimo = minimoDeLaFecha(todas.filter((novedad) => novedad.fecha === fecha));
      if (minimo === null) return null;
      const delDia = por(deCentavosEnteros(minimo), proporcionDeLaJornada(tramo.condicion));
      exigido += aEntero(por(delDia, cuenta));
    }
  }
  return exigido;
}

/** Lo que exige el mínimo por los días laborados; `null` si no se sabe. */
function exigidoDe(contexto: ContextoDeCalculo, dias: readonly DiasDelTramo[]): number | null {
  const trabajados = sumaDe(dias.map((tramo) => (tramo.esJornalero ? tramo.laborados : tramo.pagados)));
  if (trabajados.num === 0n) return null;
  const porFecha = exigidoPorFecha(contexto, dias);
  if (porFecha !== null) return porFecha;
  const minimo = minimoDeLaJornada(dias, contexto);
  return minimo === null ? null : aEntero(por(minimo, trabajados));
}

/**
 * Compara el salario ordinario de los días laborados con el mínimo que les toca; `null` si no se puede (sin mínimo o sin
 * días). El mínimo del período se redondea al centavo como las líneas: quien gana justo el mínimo no queda bajo.
 */
function contraElMinimo(
  contexto: ContextoDeCalculo,
  dias: readonly DiasDelTramo[],
  lineas: readonly LineaCalculada[],
): 'menor' | 'igual' | 'mayor' | null {
  const exigido = exigidoDe(contexto, dias);
  if (exigido === null) return null;
  const agricola = dias.some(({ tramo }) => tramo.condicion.actividad === 'agricola');
  const total = totalParaElMinimo(salarioYEspecie(lineas.map(paraElMinimo)), agricola);
  if (total < exigido) return 'menor';
  return total > exigido ? 'mayor' : 'igual';
}

/**
 * ¿El salario ordinario por jornada queda bajo el mínimo diario de la actividad y la circunscripción? (§3.11, D8). Se
 * compara el promedio por día laborado (al destajista, su devengado ordinario entre los días laborados) con el mínimo
 * (el diario o, por mes y quincena, el mensual publicado), proporcional a la jornada parcial. Avisa, no bloquea. Sin mínimo
 * o sin días no se revisa: no se adivina.
 */
export const estaBajoElMinimo = (
  contexto: ContextoDeCalculo,
  dias: readonly DiasDelTramo[],
  lineas: readonly LineaCalculada[],
): boolean => contraElMinimo(contexto, dias, lineas) === 'menor';

/** ¿El salario ordinario no supera el mínimo («gana el mínimo o menos», CT art. 96 a)? Sin mínimo conocido, no. */
export const noSuperaElMinimo = (
  contexto: ContextoDeCalculo,
  dias: readonly DiasDelTramo[],
  lineas: readonly LineaCalculada[],
): boolean => ['menor', 'igual'].includes(contraElMinimo(contexto, dias, lineas) ?? 'mayor');
