import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { planillaExistente } from '../planillas/dependencias-de-planillas.js';
import type { DependenciasDeNovedades } from './dependencias-de-novedades.js';

/** Revisa de entrada que la planilla admita novedades, para rechazar todo un archivo en vez de fila por fila. */
export class ExigirPlanillaParaNovedades {
  constructor(private readonly dependencias: Pick<DependenciasDeNovedades, 'unidadDeTrabajo' | 'planillas'>) {}

  /**
   * @throws RecursoNoEncontrado si la planilla no existe o el usuario no la ve.
   * @throws PlanillaNoEditable si la planilla no es un borrador.
   */
  ejecutar(operador: Operador, planillaId: string): Promise<void> {
    const { unidadDeTrabajo, planillas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      (await planillaExistente(planillas, planillaId)).exigirBorradorParaNovedades();
    });
  }
}
