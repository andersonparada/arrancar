import type { Referencia } from '../ciclos-de-conceptos.js';
import { aCentavosDelResultado } from '../formula/escala.js';
import { evaluarFormula } from '../formula/evaluador.js';
import { ordenDeCalculo, referenciasDeFormulas } from '../formula/referencias-de-formulas.js';
import { basesDe, devengadoParaCalculosDe } from './bases.js';
import type { ContextoDeCalculo } from './contexto.js';
import type { DiasDelTramo } from './dias.js';
import { porcentajeDe } from './dinero.js';
import type { ConceptoAsignado, ConceptoDeCalculo } from './entrada.js';
import { ValorDeConceptoFaltante } from './errores-de-calculo.js';
import { lineaDe, sumaDeLineas } from './lineas.js';
import type { LineaCalculada } from './salida.js';
import { conceptosCalculados, parametrosDeFormula, variablesDeFormula } from './variables-de-formula.js';

const DEPENDEN_DE_OTRAS_LINEAS = ['porcentaje', 'formula'];

/** Los conceptos que dependen de otras líneas, con lo asignado a la persona (el del último tramo manda). */
function asignadosDependientes(contexto: ContextoDeCalculo): Map<string, ConceptoAsignado> {
  const asignados = new Map<string, ConceptoAsignado>();
  for (const { asignados: delTramo } of contexto.entrada.tramos) {
    for (const asignado of delTramo) {
      if (DEPENDEN_DE_OTRAS_LINEAS.includes(asignado.concepto.formaDeCalculo)) {
        asignados.set(asignado.concepto.id, asignado);
      }
    }
  }
  return asignados;
}

/** Las referencias entre conceptos del catálogo: las que nombran las fórmulas y las de la base `conceptos`. */
function referenciasDelCatalogo(conceptos: readonly ConceptoDeCalculo[]): Referencia[] {
  const deBases = conceptos.flatMap(({ id, conceptosBaseIds }) =>
    conceptosBaseIds.map((base) => ({ concepto: id, base })),
  );
  return [...referenciasDeFormulas(conceptos), ...deBases];
}

function montoDePorcentaje(
  concepto: ConceptoDeCalculo,
  valor: string,
  lineas: readonly LineaCalculada[],
): { monto: number; base: number } {
  const bases = basesDe(lineas);
  const base = {
    seguridad_social: bases.seguridadSocial,
    isr: bases.isr,
    ordinario: bases.ordinaria,
    devengado: devengadoParaCalculosDe(lineas),
    conceptos: sumaDeLineas(lineas, (linea) => concepto.conceptosBaseIds.includes(linea.conceptoId)),
  }[concepto.baseDePorcentaje ?? 'devengado'];
  return { monto: porcentajeDe(base, valor), base };
}

function lineaDelDependiente(
  { concepto, valor }: ConceptoAsignado,
  datos: { contexto: ContextoDeCalculo; dias: readonly DiasDelTramo[]; lineas: readonly LineaCalculada[] },
): LineaCalculada {
  const { contexto, dias, lineas } = datos;
  if (concepto.formaDeCalculo === 'formula') {
    if (concepto.formula === null) throw new ValorDeConceptoFaltante(concepto.codigo);
    const resultado = evaluarFormula(concepto.formula, {
      variables: variablesDeFormula(contexto, dias, lineas),
      parametros: parametrosDeFormula(contexto),
      conceptos: conceptosCalculados(lineas),
    });
    return lineaDe(concepto, { monto: Number(aCentavosDelResultado(resultado)), origen: 'condicion' });
  }
  const texto = valor ?? concepto.valor;
  if (texto === null) throw new ValorDeConceptoFaltante(concepto.codigo);
  const { monto, base } = montoDePorcentaje(concepto, texto, lineas);
  return lineaDe(concepto, { monto, origen: 'condicion', valor: texto, base });
}

/**
 * Los porcentajes y las fórmulas, en el orden del grafo de referencias (cada uno después de los que usa; §3.3). Calcula
 * con lo que ya hay en el recibo: ingresos de la condición, novedades, séptimo, asuetos y bonificación.
 */
export function lineasDependientes(
  contexto: ContextoDeCalculo,
  dias: readonly DiasDelTramo[],
  existentes: readonly LineaCalculada[],
): LineaCalculada[] {
  const asignados = asignadosDependientes(contexto);
  if (asignados.size === 0) return [];
  const { conceptos } = contexto.entrada;
  const orden = ordenDeCalculo(
    conceptos.map(({ id }) => id),
    referenciasDelCatalogo(conceptos),
  );
  const nuevas: LineaCalculada[] = [];
  for (const id of orden) {
    const asignado = asignados.get(id);
    if (asignado === undefined) continue;
    nuevas.push(lineaDelDependiente(asignado, { contexto, dias, lineas: [...existentes, ...nuevas] }));
  }
  return nuevas;
}
