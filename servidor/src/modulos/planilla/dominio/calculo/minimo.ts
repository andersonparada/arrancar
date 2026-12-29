import { COMPLEMENTO_DE_COMISION } from './comision.js';
import { minimoDeUnDiaDeComision } from './minimo-de-comision.js';
import type { ContextoDeCalculo } from './contexto.js';
import type { DiasDelTramo } from './dias.js';
import { deCentavosEnteros } from './dinero.js';
import type { TramoDeCalculo } from './entrada.js';
import { minimoDeLaFecha } from './dia-por-completar.js';
import { CONCEPTO_DEL_PRIMER_DIA } from './primer-dia.js';
import { aEntero, aEnteroHaciaAbajo, entre, fraccion, por, sumaDe, type Fraccion } from './fraccion.js';
import { diasDelPeriodo } from '../periodos-de-planilla.js';
import { proporcionDeLaJornada } from './jornada-parcial.js';
import { salarioYEspecie, topeDeLaEspecie, totalParaElMinimo, type LineaParaElMinimo } from './salario-por-jornada.js';
import type { LineaCalculada } from './salida.js';

/** En el recibo de vacaciones lo gozado es el salario de esos días; en los demás manda la naturaleza. */
const paraElMinimo = (linea: LineaCalculada, contexto: ContextoDeCalculo): LineaParaElMinimo => ({
  ...linea,
  // El primer día de una incapacidad no se laboró: su pago no puede tapar un día trabajado bajo el mínimo.
  cuentaParaMinimo:
    linea.claveDeSistema !== CONCEPTO_DEL_PRIMER_DIA &&
    (linea.afectaciones.cuentaParaMinimo ||
      (contexto.entrada.diasDelGocePagado !== undefined && linea.naturaleza === 'vacaciones_gozadas')),
});

/**
 * La comisión es salario: cuentan para el mínimo ella, su sexta parte, su asueto y su complemento (PL-COM). A quien cobra
 * solo comisión, siempre; el mínimo mensual ya trae los descansos.
 */
function conLaComision(linea: LineaCalculada, contexto: ContextoDeCalculo): LineaParaElMinimo {
  const deComision = linea.naturaleza === 'comision' || linea.claveDeSistema === COMPLEMENTO_DE_COMISION;
  if (!deComision) return paraElMinimo(linea, contexto);
  return { ...linea, origen: 'condicion', cuentaParaMinimo: true };
}

/** Los días de calendario de los tramos que traen el concepto y, de esos, los que ya estaban consentidos. */
function diasConsentidos(conceptoId: string, tramos: readonly TramoDeCalculo[]) {
  const dias = { asignados: 0, consentidos: 0 };
  for (const { desde, hasta, asignados } of tramos) {
    const consentimiento = asignados.find(({ concepto }) => concepto.id === conceptoId)?.consentimientoEn;
    if (!consentimiento) continue;
    dias.asignados += diasDelPeriodo({ desde, hasta });
    if (consentimiento > hasta) continue;
    dias.consentidos += diasDelPeriodo({ desde: consentimiento > desde ? consentimiento : desde, hasta });
  }
  return dias;
}

/**
 * Qué parte de lo que paga ese concepto ya estaba consentida. Se mide solo dentro de los días en que estuvo asignado: la
 * línea ya paga solo esos, así que contar los anteriores (un alta a mitad de período) la rebajaría dos veces.
 */
function parteConsentida(conceptoId: string, { entrada }: ContextoDeCalculo): Fraccion {
  const { asignados, consentidos } = diasConsentidos(conceptoId, entrada.tramos);
  return asignados === 0 ? fraccion(1) : fraccion(consentidos, asignados);
}

/** El dinero y la especie del recibo que se comparan con el mínimo; la especie, solo desde que se consintió. */
function partesDelRecibo(
  contexto: ContextoDeCalculo,
  lineas: readonly LineaCalculada[],
  medir: typeof paraElMinimo = conLaComision,
) {
  const consentidas = lineas.map((linea) =>
    linea.naturaleza === 'especie_alimentos_campo'
      ? { ...linea, monto: aEnteroHaciaAbajo(por(fraccion(linea.monto), parteConsentida(linea.conceptoId, contexto))) }
      : linea,
  );
  return salarioYEspecie(consentidas.map((linea) => medir(linea, contexto)));
}

const esAgricola = (dias: readonly DiasDelTramo[]): boolean =>
  dias.some(({ tramo }) => tramo.condicion.actividad === 'agricola');

/** ¿Los alimentos en especie pasan de lo que cuenta para el mínimo? Solo se avisa: el exceso no se descuenta. */
export function especieSobreElTope(
  contexto: ContextoDeCalculo,
  dias: readonly DiasDelTramo[],
  lineas: readonly LineaCalculada[],
): boolean {
  const partes = partesDelRecibo(contexto, lineas);
  return esAgricola(dias) && partes.especie > 0 && partes.especie > topeDeLaEspecie(partes);
}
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
  const soloComision = dias[dias.length - 1]?.tramo.condicion.tipoDePago === 'comision';
  const completo = soloComision ? minimoDeUnDiaDeComision(contexto) : minimoPorDia(dias, contexto);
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

interface ComparacionConElMinimo {
  dias: readonly DiasDelTramo[];
  lineas: readonly LineaCalculada[];
  medir?: typeof paraElMinimo;
}

/**
 * Compara el salario ordinario de los días laborados con el mínimo que les toca; `null` si no se puede (sin mínimo o sin
 * días). El mínimo del período se redondea al centavo como las líneas: quien gana justo el mínimo no queda bajo.
 */
function contraElMinimo(
  contexto: ContextoDeCalculo,
  { dias, lineas, medir }: ComparacionConElMinimo,
): 'menor' | 'igual' | 'mayor' | null {
  const exigido = exigidoDe(contexto, dias);
  if (exigido === null) return null;
  const total = totalParaElMinimo(partesDelRecibo(contexto, lineas, medir), esAgricola(dias));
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
): boolean => contraElMinimo(contexto, { dias, lineas }) === 'menor';

/**
 * ¿El sueldo o jornal queda bajo el mínimo y solo la comisión lo alcanza? No es incumplimiento, pero en un período sin
 * comisión habrá que completarlo (PL-COM).
 */
export function fijoBajoElMinimo(
  contexto: ContextoDeCalculo,
  dias: readonly DiasDelTramo[],
  lineas: readonly LineaCalculada[],
): boolean {
  const hayFijo = contexto.entrada.tramos.every(({ condicion }) => condicion.tipoDePago !== 'comision');
  if (!hayFijo || !lineas.some(({ naturaleza }) => naturaleza === 'comision')) return false;
  if (estaBajoElMinimo(contexto, dias, lineas)) return false;
  return contraElMinimo(contexto, { dias, lineas, medir: paraElMinimo }) === 'menor';
}

/** ¿El salario ordinario no supera el mínimo («gana el mínimo o menos», CT art. 96 a)? Sin mínimo conocido, no. */
export const noSuperaElMinimo = (
  contexto: ContextoDeCalculo,
  dias: readonly DiasDelTramo[],
  lineas: readonly LineaCalculada[],
): boolean => ['menor', 'igual'].includes(contraElMinimo(contexto, { dias, lineas }) ?? 'mayor');
