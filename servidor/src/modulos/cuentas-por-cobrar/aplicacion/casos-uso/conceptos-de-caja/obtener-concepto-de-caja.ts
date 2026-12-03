import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ConceptoDeCajaDto } from '../../dto/concepto-de-caja.dto.js';
import type { DependenciasDeConceptosDeCaja } from './dependencias-de-conceptos-de-caja.js';

export class ObtenerConceptoDeCaja {
  constructor(private readonly dependencias: Pick<DependenciasDeConceptosDeCaja, 'unidadDeTrabajo' | 'consultas'>) {}

  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  ejecutar(operador: Operador, conceptoDeCajaId: string): Promise<ConceptoDeCajaDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.obtener(conceptoDeCajaId));
  }
}
