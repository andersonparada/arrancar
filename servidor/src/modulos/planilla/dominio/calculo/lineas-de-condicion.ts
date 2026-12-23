import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { EspecieNoAdmitida } from '../errores-de-trabajador.js';
import { ultimoDiaDelMes } from '../periodos-de-planilla.js';
import { diasDeLaUnidad, diasDelRango } from './calendario-de-calculo.js';
import type { ContextoDeCalculo } from './contexto.js';
import type { DiasDelTramo } from './dias.js';
import { centavosDeTexto, deCentavosEnteros, numeroDeTexto } from './dinero.js';
import type { ConceptoAsignado, TramoDeCalculo } from './entrada.js';
import { ValorDeConceptoFaltante } from './errores-de-calculo.js';
import { CERO, aEntero, aTexto, entre, fraccion, por, sumar, type Fraccion } from './fraccion.js';
import { lineaDe } from './lineas.js';
import type { LineaCalculada } from './salida.js';
import { valorPactado } from './tarifas.js';

/** Los días de base de un tramo: los pagados por el calendario (sueldo) o los laborados y con goce (jornalero). */
type Dias = DiasDelTramo;

const MENSAJE_DE_ESPECIE =
  'Los alimentos en especie exigen el consentimiento del trabajador y una condición de actividad agrícola (Constitución art. 102 d).';

/** La especie de alimentos del campo exige el consentimiento y la actividad agrícola (C1): si faltan, no se paga. */
function exigirRequisitosDeEspecie({ concepto, consentimientoEn }: ConceptoAsignado, dias: Dias): void {
  if (concepto.naturaleza !== 'especie_alimentos_campo') return;
  if (consentimientoEn === null || dias.tramo.condicion.actividad !== 'agricola')
    throw new EspecieNoAdmitida(MENSAJE_DE_ESPECIE);
}

/** El sueldo sin valor propio paga el salario de la condición por los días pagados, en la unidad en que se pactó. */
function sueldoDeLaCondicion(asignado: ConceptoAsignado, dias: Dias, contexto: ContextoDeCalculo): LineaCalculada {
  const { salarioBase, unidadDelSalario } = dias.tramo.condicion;
  if (salarioBase === null || unidadDelSalario === null) throw new ValorDeConceptoFaltante(asignado.concepto.codigo);
  const delaUnidad = diasDeLaUnidad(unidadDelSalario, contexto.convencion);
  const completo = deCentavosEnteros(salarioBase);
  const monto = asignado.concepto.proporcional ? entre(por(completo, dias.pagados), fraccion(delaUnidad)) : completo;
  return lineaDe(asignado.concepto, {
    monto: aEntero(monto),
    origen: 'condicion',
    cantidad: aTexto(dias.pagados),
    valor: deCentavos(salarioBase),
  });
}

function montoFijo(asignado: ConceptoAsignado, dias: Dias, contexto: ContextoDeCalculo): LineaCalculada {
  const texto = asignado.valor ?? asignado.concepto.valor;
  if (texto === null && asignado.concepto.naturaleza === 'salario_ordinario') {
    return sueldoDeLaCondicion(asignado, dias, contexto);
  }
  if (texto === null) throw new ValorDeConceptoFaltante(asignado.concepto.codigo);
  const completo = centavosDeTexto(texto);
  const nominales = diasDelRango(contexto.entrada.periodo, contexto.convencion);
  const monto = asignado.concepto.proporcional ? entre(por(completo, dias.pagados), fraccion(nominales)) : completo;
  return lineaDe(asignado.concepto, { monto: aEntero(monto), origen: 'condicion', valor: texto });
}

/** Los días que reparten el monto mensual: 30 con el mes comercial; con días reales, los del mes en que termina el período. */
const diasQueRepartenElMes = ({ convencion }: ContextoDeCalculo, hasta: string): number =>
  convencion.comercial ? convencion.divisorMensual : Number(ultimoDiaDelMes(hasta).slice(8));

/** Un monto por mes calendario repartido por los días en la relación; el tope y el cierre del mes los pone el motor (C10). */
function montoMensual(asignado: ConceptoAsignado, dias: Dias, contexto: ContextoDeCalculo): LineaCalculada {
  const tarifa = valorPactado(asignado.concepto, dias.tramo, contexto.convencion);
  const proporcion = entre(fraccion(dias.enLaRelacion), fraccion(diasQueRepartenElMes(contexto, dias.tramo.hasta)));
  return lineaDe(asignado.concepto, {
    monto: aEntero(por(tarifa.centavos, proporcion)),
    origen: 'condicion',
    valor: tarifa.texto,
    cantidad: String(dias.enLaRelacion),
  });
}

/** La cantidad de una línea por día, hora o unidad: la pactada, o los días pagados en el sueldo; el jornalero la trae de sus novedades. */
function cantidadDeLaLinea(asignado: ConceptoAsignado, dias: Dias): Fraccion | null {
  if (asignado.cantidad !== null) return numeroDeTexto(asignado.cantidad);
  const { formaDeCalculo } = asignado.concepto;
  return formaDeCalculo === 'por_dia' && !dias.esJornalero ? dias.pagados : null;
}

function porCantidad(asignado: ConceptoAsignado, dias: Dias, contexto: ContextoDeCalculo): LineaCalculada | null {
  const cantidad = cantidadDeLaLinea(asignado, dias);
  if (cantidad === null) return null;
  const tarifa = valorPactado(asignado.concepto, dias.tramo, contexto.convencion);
  const extra =
    asignado.concepto.naturaleza === 'salario_extraordinario' && asignado.concepto.formaDeCalculo === 'por_hora';
  const bruto = por(tarifa.centavos, cantidad);
  return lineaDe(asignado.concepto, {
    monto: aEntero(extra ? por(bruto, contexto.recargoDeHorasExtra) : bruto),
    origen: 'condicion',
    valor: tarifa.texto,
    cantidad: aTexto(cantidad),
  });
}

/** La línea de un concepto asignado, o `null` si no paga por sí mismo (porcentajes y fórmulas, que dependen de otras líneas). */
function lineaDelAsignado(asignado: ConceptoAsignado, dias: Dias, contexto: ContextoDeCalculo): LineaCalculada | null {
  exigirRequisitosDeEspecie(asignado, dias);
  switch (asignado.concepto.formaDeCalculo) {
    case 'monto_fijo':
      return montoFijo(asignado, dias, contexto);
    case 'monto_mensual':
      return montoMensual(asignado, dias, contexto);
    case 'por_dia':
    case 'por_hora':
    case 'por_unidad':
      return porCantidad(asignado, dias, contexto);
    default:
      return null;
  }
}

/** Un monto fijo sin proporcionalidad se paga o descuenta una sola vez por recibo, con el valor del último tramo. */
const esUnicoPorRecibo = ({ concepto }: ConceptoAsignado): boolean =>
  concepto.formaDeCalculo === 'monto_fijo' && !concepto.proporcional;

/** Los conceptos únicos por recibo con el último tramo en que están asignados. */
function ultimoTramoDeLosUnicos(tramos: readonly Dias[]): Map<string, Dias> {
  const ultimos = new Map<string, Dias>();
  for (const dias of tramos) {
    for (const asignado of dias.tramo.asignados.filter(esUnicoPorRecibo)) ultimos.set(asignado.concepto.id, dias);
  }
  return ultimos;
}

/** Las líneas que los conceptos de la condición pagan o descuentan por sí solos, tramo por tramo. */
export function lineasDeLaCondicion(tramos: readonly Dias[], contexto: ContextoDeCalculo): LineaCalculada[] {
  const ultimos = ultimoTramoDeLosUnicos(tramos);
  const toca = (asignado: ConceptoAsignado, dias: Dias): boolean =>
    !esUnicoPorRecibo(asignado) || ultimos.get(asignado.concepto.id) === dias;
  return tramos.flatMap((dias) =>
    dias.tramo.asignados
      .filter((asignado) => toca(asignado, dias))
      .flatMap((asignado) => lineaDelAsignado(asignado, dias, contexto) ?? []),
  );
}

/** Lo que las líneas ordinarias de la condición ya pagan por cada día, en centavos exactos. */
export interface ParteDiariaDeLaCondicion {
  /** El sueldo de la condición: es el salario pactado, así que cuenta para el mínimo y para el jornal. */
  salario: Fraccion;
  /** Otros montos ordinarios de la condición: cuentan para el mínimo, pero no rebajan el jornal pactado. */
  otros: Fraccion;
  /** Alimentos en especie: cuentan para el mínimo solo en lo agrícola y con tope (C1); nunca rebajan el jornal. */
  especie: Fraccion;
}

const esSueldoDeLaCondicion = ({ concepto, valor }: ConceptoAsignado): boolean =>
  concepto.formaDeCalculo === 'monto_fijo' && valor === null && concepto.valor === null;

/** El sueldo de la condición por un día, en la unidad en que se pactó. */
function sueldoDeUnDia({ condicion }: TramoDeCalculo, { convencion }: ContextoDeCalculo): Fraccion {
  const { salarioBase, unidadDelSalario } = condicion;
  if (salarioBase === null || unidadDelSalario === null) return CERO;
  return entre(deCentavosEnteros(salarioBase), fraccion(diasDeLaUnidad(unidadDelSalario, convencion)));
}

/** El monto de un asignado ordinario repartido a un día, sea cual sea la forma en que la condición lo paga. */
function porUnDia(asignado: ConceptoAsignado, tramo: TramoDeCalculo, contexto: ContextoDeCalculo): Fraccion {
  const { convencion, entrada } = contexto;
  if (esSueldoDeLaCondicion(asignado)) return sueldoDeUnDia(tramo, contexto);
  const nominales = fraccion(diasDelRango(entrada.periodo, convencion));
  const { formaDeCalculo } = asignado.concepto;
  if (formaDeCalculo === 'monto_fijo') {
    return entre(centavosDeTexto(asignado.valor ?? asignado.concepto.valor ?? '0'), nominales);
  }
  if (formaDeCalculo === 'monto_mensual') {
    const delMes = fraccion(diasQueRepartenElMes(contexto, tramo.hasta));
    return entre(valorPactado(asignado.concepto, tramo, convencion).centavos, delMes);
  }
  if (asignado.cantidad === null) return CERO;
  const tarifa = valorPactado(asignado.concepto, tramo, convencion).centavos;
  return entre(por(tarifa, numeroDeTexto(asignado.cantidad)), nominales);
}

/** Lo que un día de la persona ya recibe por su condición, para no completarlo otra vez (PL-DIA §19.3). */
export function parteDiariaDeLaCondicion(tramo: TramoDeCalculo, contexto: ContextoDeCalculo): ParteDiariaDeLaCondicion {
  const cuentan = tramo.asignados.filter(({ concepto }) => concepto.afectaciones.cuentaParaMinimo);
  const de = (naturaleza: string) => cuentan.filter(({ concepto }) => concepto.naturaleza === naturaleza);
  const ordinarios = de('salario_ordinario');
  const suma = (lista: ConceptoAsignado[]) =>
    lista.reduce((total, asignado) => sumar(total, porUnDia(asignado, tramo, contexto)), CERO);
  return {
    salario: suma(ordinarios.filter(esSueldoDeLaCondicion)),
    otros: suma(ordinarios.filter((asignado) => !esSueldoDeLaCondicion(asignado))),
    especie: suma(de('especie_alimentos_campo')),
  };
}
