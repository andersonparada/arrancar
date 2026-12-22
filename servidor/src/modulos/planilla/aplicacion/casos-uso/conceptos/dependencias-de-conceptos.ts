import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { exigirSinCiclo } from '../../../dominio/ciclos-de-conceptos.js';
import type { Concepto } from '../../../dominio/concepto.js';
import { ConceptoInvalido, FormulaConCiclo, FormulaInvalida } from '../../../dominio/errores-de-concepto.js';
import { usosDeFormula } from '../../../dominio/formula/usos-de-formula.js';
import type { ConsultasConceptos } from '../../puertos/consultas-conceptos.js';
import type { RepositorioConceptos } from '../../puertos/repositorio-conceptos.js';

/** Lo que usan los casos de uso de los conceptos. */
export interface DependenciasDeConceptos {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioConceptos;
  consultas: ConsultasConceptos;
  auditoria: Auditoria;
}

/** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
export async function conceptoExistente(repositorio: RepositorioConceptos, id: string): Promise<Concepto> {
  const concepto = await repositorio.buscar(Identificador.desde(id));
  if (!concepto) throw new RecursoNoEncontrado('El concepto');
  return concepto;
}

/** Los códigos de concepto que nombra la fórmula, ya como ids de la empresa. */
async function idsDeLaFormula(repositorio: RepositorioConceptos, concepto: Concepto): Promise<string[]> {
  const { formula, codigo } = concepto.instantanea();
  if (formula === null) return [];
  const codigos = usosDeFormula(formula).conceptos;
  if (codigos.includes(codigo)) throw new FormulaConCiclo();
  const ids = await repositorio.idsPorCodigo(codigos);
  const faltante = codigos.find((nombre) => !ids.has(nombre));
  if (faltante !== undefined) throw new FormulaInvalida(`La fórmula nombra un concepto que no existe: «${faltante}».`);
  return [...ids.values()];
}

/**
 * Los conceptos que usa uno (como base o en su fórmula) deben existir y no cerrar un círculo con los demás de la
 * empresa.
 * @throws ConceptoInvalido si alguna base no existe o nombra el reintegro de un descuento.
 * @throws FormulaInvalida si la fórmula nombra un código que no existe.
 * @throws FormulaConCiclo si las referencias cierran un círculo.
 */
export async function exigirReferenciasValidas(repositorio: RepositorioConceptos, concepto: Concepto): Promise<void> {
  const { id, conceptosBaseIds } = concepto.instantanea();
  if (conceptosBaseIds.length > 0 && !(await repositorio.existenTodos(conceptosBaseIds))) {
    throw new ConceptoInvalido('Alguno de los conceptos de la base no existe.');
  }
  const usados = [...new Set([...conceptosBaseIds, ...(await idsDeLaFormula(repositorio, concepto))])];
  if (usados.length === 0) return;
  if (await repositorio.algunoDevuelveDescuento(usados)) {
    throw new ConceptoInvalido(
      'El reintegro de un descuento no es salario: no puede entrar en la base ni en la fórmula de otro concepto.',
    );
  }
  exigirSinCiclo(await repositorio.referencias(), { conceptoId: id.valor, basesIds: usados });
}
