import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ConceptoDeCajaDto } from '../../dto/concepto-de-caja.dto.js';
import type { DependenciasDeConceptosDeCaja } from './dependencias-de-conceptos-de-caja.js';
import { SembrarConceptosDeCaja } from './sembrar-conceptos-de-caja.js';

type DependenciasDeLista = Pick<DependenciasDeConceptosDeCaja, 'unidadDeTrabajo' | 'consultas' | 'repositorio'>;

/** Los conceptos de caja de la empresa, por nombre; si aún no tiene ninguno, primero se le siembra la lista inicial. */
export class ListarConceptosDeCaja {
  private readonly sembrar: SembrarConceptosDeCaja;

  constructor(private readonly dependencias: DependenciasDeLista) {
    this.sembrar = new SembrarConceptosDeCaja(dependencias);
  }

  ejecutar(operador: Operador): Promise<ConceptoDeCajaDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await this.sembrar.ejecutar(operador);
      return consultas.listar();
    });
  }
}
