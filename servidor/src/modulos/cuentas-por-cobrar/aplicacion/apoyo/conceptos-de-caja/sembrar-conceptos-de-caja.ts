import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { CONCEPTOS_DE_CAJA_INICIALES, ConceptoDeCaja } from '../../../dominio/concepto-de-caja.js';
import type { DependenciasDeConceptosDeCaja } from './dependencias-de-conceptos-de-caja.js';

/**
 * Da a la empresa su lista inicial de conceptos de caja (semilla perezosa, §9.2). Solo actúa si no tiene ninguno: una
 * vez sembrada, la empresa manda. Corre dentro de la unidad de trabajo de quien la llama.
 */
export class SembrarConceptosDeCaja {
  constructor(private readonly dependencias: Pick<DependenciasDeConceptosDeCaja, 'repositorio'>) {}

  async ejecutar(operador: Operador): Promise<void> {
    const { repositorio } = this.dependencias;
    if (await repositorio.hayAlguno()) return;
    const empresaId = Identificador.desde<'Empresa'>(operador.empresaId);
    await repositorio.sembrar(CONCEPTOS_DE_CAJA_INICIALES.map((datos) => ConceptoDeCaja.crear(empresaId, datos)));
  }
}
