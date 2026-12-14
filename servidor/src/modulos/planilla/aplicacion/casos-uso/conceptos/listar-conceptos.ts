import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ConceptoDto } from '../../dto/concepto.dto.js';
import type { DependenciasDeConceptos } from './dependencias-de-conceptos.js';
import { SembrarConceptosDeLey } from './sembrar-conceptos-de-ley.js';

/** Los conceptos de la empresa; si aún no tiene los de ley, primero se le siembran. */
export class ListarConceptos {
  private readonly sembrar: SembrarConceptosDeLey;

  constructor(
    private readonly dependencias: Pick<DependenciasDeConceptos, 'unidadDeTrabajo' | 'consultas' | 'repositorio'>,
  ) {
    this.sembrar = new SembrarConceptosDeLey(dependencias.repositorio);
  }

  ejecutar(operador: Operador): Promise<ConceptoDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await this.sembrar.ejecutar(operador);
      return consultas.listar();
    });
  }
}
