import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { EspecieNoAdmitida } from '../errores-de-trabajador.js';
import { ultimoDiaDelMes } from '../periodos-de-planilla.js';
import { diasDeLaUnidad, diasDelRango } from './calendario-de-calculo.js';
import type { ContextoDeCalculo } from './contexto.js';
import { diasSinGoce, gozadosEn } from './dias-de-goce.js';
import type { DiasDelTramo } from './dias.js';
import { centavosDeTexto, deCentavosEnteros, numeroDeTexto } from './dinero.js';
import type { ConceptoAsignado } from './entrada.js';
import { ValorDeConceptoFaltante } from './errores-de-calculo.js';
import { aEntero, aTexto, entre, fraccion, por, type Fraccion } from './fraccion.js';
import { lineaDe } from './lineas.js';
import { esSalarioOrdinario, formaDeSalario, rebajaPorGoce } from './rebaja-por-goce.js';
import type { LineaCalculada } from './salida.js';
import { baseDeLaHoraExtra } from './piso-de-la-hora-extra.js';
import { precioEscrito, valorPactado } from './tarifas.js';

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

/**
 * Lo que el período paga de un monto fijo: por los días pagados si baja con ellos; el que paga el período entero pierde,
 * si es salario ordinario, la parte de sus días de goce, que ya los paga la planilla de vacaciones (`rebajaPorGoce`).
 */
function delPeriodo(
  completo: Fraccion,
  { asignado, divisor }: { asignado: ConceptoAsignado; divisor: number },
  { dias, contexto }: { dias: Dias; contexto: ContextoDeCalculo },
): Fraccion {
  if (rebajaPorGoce(formaDeSalario(asignado)) === 'con_sus_dias') {
    return entre(por(completo, dias.pagados), fraccion(divisor));
  }
  if (!esSalarioOrdinario(asignado)) return completo;
  const { periodo } = contexto.entrada;
  const pagados = diasSinGoce(periodo, contexto, contexto.convencion);
  return entre(por(completo, pagados), fraccion(diasDelRango(periodo, contexto.convencion)));
}

/** El sueldo sin valor propio paga el salario de la condición por los días pagados, en la unidad en que se pactó. */
function sueldoDeLaCondicion(asignado: ConceptoAsignado, dias: Dias, contexto: ContextoDeCalculo): LineaCalculada {
  const { salarioBase, unidadDelSalario } = dias.tramo.condicion;
  if (salarioBase === null || unidadDelSalario === null) throw new ValorDeConceptoFaltante(asignado.concepto.codigo);
  const delaUnidad = diasDeLaUnidad(unidadDelSalario, contexto.convencion);
  const completo = deCentavosEnteros(salarioBase);
  const monto = delPeriodo(completo, { asignado, divisor: delaUnidad }, { dias, contexto });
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
  const monto = delPeriodo(completo, { asignado, divisor: nominales }, { dias, contexto });
  return lineaDe(asignado.concepto, { monto: aEntero(monto), origen: 'condicion', valor: texto });
}

/** Los días que reparten el monto mensual: 30 con el mes comercial; con días reales, los del mes en que termina el período. */
export const diasQueRepartenElMes = ({ convencion }: ContextoDeCalculo, hasta: string): number =>
  convencion.comercial ? convencion.divisorMensual : Number(ultimoDiaDelMes(hasta).slice(8));

/** Un monto por mes calendario repartido por los días en la relación; el tope y el cierre del mes los pone el motor (C10). */
function montoMensual(asignado: ConceptoAsignado, dias: Dias, contexto: ContextoDeCalculo): LineaCalculada {
  const tarifa = valorPactado(asignado.concepto, dias.tramo, contexto.convencion);
  const gozados = esSalarioOrdinario(asignado) ? gozadosEn(dias.tramo, contexto) : 0;
  const cuentan = Math.max(0, dias.enLaRelacion - gozados);
  const proporcion = entre(fraccion(cuentan), fraccion(diasQueRepartenElMes(contexto, dias.tramo.hasta)));
  return lineaDe(asignado.concepto, {
    monto: aEntero(por(tarifa.centavos, proporcion)),
    origen: 'condicion',
    valor: tarifa.texto,
    cantidad: String(cuentan),
  });
}

/** La cantidad de una línea por día, hora o unidad: la pactada, o los días pagados en el sueldo; el jornalero la trae de sus novedades. */
function cantidadDeLaLinea(asignado: ConceptoAsignado, dias: Dias): Fraccion | null {
  if (asignado.cantidad !== null) return numeroDeTexto(asignado.cantidad);
  const { formaDeCalculo } = asignado.concepto;
  return formaDeCalculo === 'por_dia' && !dias.esJornalero ? dias.pagados : null;
}

/** La tarifa de un concepto por cantidad; la hora extra nunca baja de su piso, con el mínimo de la planilla. */
function tarifaDeLaCantidad(asignado: ConceptoAsignado, dias: Dias, contexto: ContextoDeCalculo) {
  const { concepto } = asignado;
  const { convencion, entrada } = contexto;
  const esHoraExtra = concepto.naturaleza === 'salario_extraordinario' && concepto.formaDeCalculo === 'por_hora';
  if (!esHoraExtra) return { ...valorPactado(concepto, dias.tramo, convencion), factor: fraccion(1) };
  const referencia = { condicion: dias.tramo.condicion, minimoDiario: entrada.minimoDiario, convencion };
  const base = baseDeLaHoraExtra(precioEscrito(concepto, dias.tramo), referencia);
  if (base === null) throw new ValorDeConceptoFaltante(concepto.codigo);
  return { ...base, factor: contexto.recargoDeHorasExtra };
}

function porCantidad(asignado: ConceptoAsignado, dias: Dias, contexto: ContextoDeCalculo): LineaCalculada | null {
  const cantidad = cantidadDeLaLinea(asignado, dias);
  if (cantidad === null) return null;
  const tarifa = tarifaDeLaCantidad(asignado, dias, contexto);
  return lineaDe(asignado.concepto, {
    monto: aEntero(por(por(tarifa.centavos, cantidad), tarifa.factor)),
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
export const esUnicoPorRecibo = ({ concepto }: ConceptoAsignado): boolean =>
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
