import { horasOrdinariasDelDia } from '../reglas-de-novedad.js';
import { diasDeLaUnidad, type Convencion } from './calendario-de-calculo.js';
import { centavosDeTexto, deCentavosEnteros } from './dinero.js';
import type { ConceptoDeCalculo, CondicionDeCalculo, TramoDeCalculo } from './entrada.js';
import { ValorDeConceptoFaltante } from './errores-de-calculo.js';
import { entre, fraccion, por, type Fraccion } from './fraccion.js';

/** Horas de la jornada ordinaria de un día. */
export function horasDeLaJornada(condicion: CondicionDeCalculo): Fraccion {
  return fraccion(horasOrdinariasDelDia(condicion.jornada, condicion.horasSemanales), 100);
}

/** Lo que gana la persona por día, en centavos exactos, o `null` si no tiene salario (destajo). */
export function salarioDiario(condicion: CondicionDeCalculo, convencion: Convencion): Fraccion | null {
  const { salarioBase, unidadDelSalario } = condicion;
  if (salarioBase === null || unidadDelSalario === null) return null;
  const base = deCentavosEnteros(salarioBase);
  if (unidadDelSalario === 'hora') return por(base, horasDeLaJornada(condicion));
  return entre(base, fraccion(diasDeLaUnidad(unidadDelSalario, convencion)));
}

/** Lo que gana la persona por hora ordinaria. */
export function salarioHora(condicion: CondicionDeCalculo, convencion: Convencion): Fraccion | null {
  if (condicion.unidadDelSalario === 'hora' && condicion.salarioBase !== null) {
    return deCentavosEnteros(condicion.salarioBase);
  }
  const diario = salarioDiario(condicion, convencion);
  return diario === null ? null : entre(diario, horasDeLaJornada(condicion));
}

const ES_SALARIO = (concepto: ConceptoDeCalculo): boolean =>
  concepto.naturaleza === 'salario_ordinario' || concepto.naturaleza === 'salario_extraordinario';

/** Lo del salario que el concepto usa cuando no trae valor propio: el jornal por día, o la hora para las extra. */
function salarioParaElConcepto(concepto: ConceptoDeCalculo, tramo: TramoDeCalculo, convencion: Convencion) {
  if (!ES_SALARIO(concepto)) return null;
  if (concepto.formaDeCalculo === 'por_hora') return salarioHora(tramo.condicion, convencion);
  if (concepto.formaDeCalculo === 'por_dia') return salarioDiario(tramo.condicion, convencion);
  return null;
}

/** El precio escrito en la condición o en el concepto; `null` si no hay ninguno. */
export const precioEscrito = (concepto: ConceptoDeCalculo, tramo: TramoDeCalculo): string | null =>
  tramo.asignados.find((a) => a.concepto.id === concepto.id)?.valor ?? concepto.valor;

/** El valor pactado en la condición, o el del concepto, o (para el jornal y las horas) el salario de la persona. */
export function valorPactado(
  concepto: ConceptoDeCalculo,
  tramo: TramoDeCalculo,
  convencion: Convencion,
): { texto: string | null; centavos: Fraccion } {
  const texto = precioEscrito(concepto, tramo);
  if (texto !== null) return { texto, centavos: centavosDeTexto(texto) };
  const salario = salarioParaElConcepto(concepto, tramo, convencion);
  if (salario === null) throw new ValorDeConceptoFaltante(concepto.codigo);
  return { texto: null, centavos: salario };
}
