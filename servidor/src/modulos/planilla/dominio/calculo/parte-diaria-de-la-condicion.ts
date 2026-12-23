import { diasDelPeriodo } from '../periodos-de-planilla.js';
import { restoDelMes } from './bonificacion.js';
import { diasDeLaUnidad, diasDelRango } from './calendario-de-calculo.js';
import type { ContextoDeCalculo } from './contexto.js';
import { centavosDeTexto, deCentavosEnteros, numeroDeTexto } from './dinero.js';
import type { ConceptoAsignado, TramoDeCalculo } from './entrada.js';
import { aEntero, CERO, entre, fraccion, menor, por, sumar, type Fraccion } from './fraccion.js';
import { diasQueRepartenElMes, esUnicoPorRecibo } from './lineas-de-condicion.js';
import { valorPactado } from './tarifas.js';

/** Lo que las líneas ordinarias de la condición pagan por cada día, en centavos exactos. */
export interface ParteDiariaDeLaCondicion {
  /** El sueldo de la condición: es el salario pactado, así que cuenta para el mínimo y para el jornal. */
  salario: Fraccion;
  /** Otros montos ordinarios de la condición: cuentan para el mínimo, pero no rebajan el jornal pactado. */
  otros: Fraccion;
  /** Alimentos en especie: cuentan para el mínimo solo en lo agrícola y con tope (C1); nunca rebajan el jornal. */
  especie: Fraccion;
}

/** El día que se reparte: el tramo que lo rige y su fecha. */
export interface DiaDeLaCondicion {
  tramo: TramoDeCalculo;
  fecha: string;
}

interface Reparto extends DiaDeLaCondicion {
  contexto: ContextoDeCalculo;
}

const esSueldoDeLaCondicion = ({ concepto, valor }: ConceptoAsignado): boolean =>
  concepto.formaDeCalculo === 'monto_fijo' && valor === null && concepto.valor === null;

/** El sueldo de la condición por un día, en la unidad en que se pactó. */
function sueldoDeUnDia({ tramo, contexto }: Reparto): Fraccion {
  const { salarioBase, unidadDelSalario } = tramo.condicion;
  if (salarioBase === null || unidadDelSalario === null) return CERO;
  return entre(deCentavosEnteros(salarioBase), fraccion(diasDeLaUnidad(unidadDelSalario, contexto.convencion)));
}

/**
 * Entre cuántos días se reparte lo que el período paga una vez: los nominales y, si el período tiene más de calendario
 * (el día 31 con mes comercial), esos, para que lo contado nunca pase de lo pagado.
 */
function diasDelReparto({ entrada, convencion }: ContextoDeCalculo): Fraccion {
  return fraccion(Math.max(diasDelRango(entrada.periodo, convencion), diasDelPeriodo(entrada.periodo)));
}

/** Un monto que se paga una vez por recibo vale lo del último tramo en que está asignado, repartido entre el período. */
function delUnicoPorRecibo({ concepto }: ConceptoAsignado, reparto: Reparto): Fraccion {
  const { contexto } = reparto;
  const tieneEl = ({ asignados }: TramoDeCalculo) => asignados.some((otro) => otro.concepto.id === concepto.id);
  const tramo = contexto.entrada.tramos.filter(tieneEl).at(-1) ?? reparto.tramo;
  const ultimo = tramo.asignados.find((otro) => otro.concepto.id === concepto.id)!;
  const texto = ultimo.valor ?? ultimo.concepto.valor;
  const { salarioBase } = tramo.condicion;
  const pagado = texto === null ? deCentavosEnteros(salarioBase ?? 0) : centavosDeTexto(texto);
  return entre(pagado, diasDelReparto(contexto));
}

/**
 * Lo que el período paga de un monto mensual (sus días nominales, sin pasar de lo que falta del mes), repartido entre sus
 * días. La complementaria no paga la condición: ahí no se mira lo ya aplicado.
 */
function delMensual({ concepto }: ConceptoAsignado, { tramo, fecha, contexto }: Reparto): Fraccion {
  const { entrada, convencion } = contexto;
  const mensual = valorPactado(concepto, tramo, convencion).centavos;
  const nominales = fraccion(diasDelRango(entrada.periodo, convencion));
  const delPeriodo = entre(por(mensual, nominales), fraccion(diasQueRepartenElMes(contexto, tramo.hasta)));
  const mira = !entrada.complementaria && fecha >= entrada.periodo.desde;
  const aplicado = mira ? (entrada.aplicadoEnElMes.get(concepto.id) ?? 0) : 0;
  const queda = fraccion(restoDelMes(aEntero(mensual), aplicado));
  return entre(menor(delPeriodo, queda), diasDelReparto(contexto));
}

/** El monto de un asignado repartido a un día, sea cual sea la forma en que la condición lo paga. */
function porUnDia(asignado: ConceptoAsignado, reparto: Reparto): Fraccion {
  const { tramo, contexto } = reparto;
  if (esUnicoPorRecibo(asignado)) return delUnicoPorRecibo(asignado, reparto);
  if (esSueldoDeLaCondicion(asignado)) return sueldoDeUnDia(reparto);
  const { formaDeCalculo } = asignado.concepto;
  if (formaDeCalculo === 'monto_mensual') return delMensual(asignado, reparto);
  if (formaDeCalculo === 'monto_fijo') {
    const nominales = fraccion(diasDelRango(contexto.entrada.periodo, contexto.convencion));
    return entre(centavosDeTexto(asignado.valor ?? asignado.concepto.valor ?? '0'), nominales);
  }
  if (asignado.cantidad === null) return CERO;
  const tarifa = valorPactado(asignado.concepto, tramo, contexto.convencion).centavos;
  return entre(por(tarifa, numeroDeTexto(asignado.cantidad)), diasDelReparto(contexto));
}

/** La especie solo cuenta desde que la persona consintió (Constitución art. 102 d). */
const yaConsintio = ({ consentimientoEn }: ConceptoAsignado, fecha: string): boolean =>
  consentimientoEn !== null && consentimientoEn <= fecha;

/** Lo que un día de la persona ya recibe por su condición, para no completarlo otra vez (PL-DIA §19.3). */
export function parteDiariaDeLaCondicion(
  { tramo, fecha }: DiaDeLaCondicion,
  contexto: ContextoDeCalculo,
): ParteDiariaDeLaCondicion {
  const cuentan = tramo.asignados.filter(({ concepto }) => concepto.afectaciones.cuentaParaMinimo);
  const de = (naturaleza: string) => cuentan.filter(({ concepto }) => concepto.naturaleza === naturaleza);
  const ordinarios = de('salario_ordinario');
  const suma = (lista: ConceptoAsignado[]) =>
    lista.reduce((total, asignado) => sumar(total, porUnDia(asignado, { tramo, fecha, contexto })), CERO);
  return {
    salario: suma(ordinarios.filter(esSueldoDeLaCondicion)),
    otros: suma(ordinarios.filter((asignado) => !esSueldoDeLaCondicion(asignado))),
    especie: suma(de('especie_alimentos_campo').filter((asignado) => yaConsintio(asignado, fecha))),
  };
}
