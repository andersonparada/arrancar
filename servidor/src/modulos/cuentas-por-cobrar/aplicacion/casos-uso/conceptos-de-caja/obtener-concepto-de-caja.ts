import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ConceptoDeCajaDto } from '../../dto/concepto-de-caja.dto.js';
import type { DependenciasDeConceptosDeCaja } from '../../apoyo/conceptos-de-caja/dependencias-de-conceptos-de-caja.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

export class ObtenerConceptoDeCaja extends CasoDeUsoConFuncion<string, ConceptoDeCajaDto> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: Pick<DependenciasDeConceptosDeCaja, 'guardia' | 'consultas'>) {
    super(dependencias.guardia);
  }

  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  protected async correr(operador: Operador, conceptoDeCajaId: string): Promise<ConceptoDeCajaDto> {
    const { consultas } = this.dependencias;
    return consultas.obtener(conceptoDeCajaId);
  }
}
