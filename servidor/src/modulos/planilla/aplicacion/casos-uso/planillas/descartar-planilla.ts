import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { planillaExistente, RECURSO_DE_PLANILLAS, type DependenciasDePlanillas } from './dependencias-de-planillas.js';

export class DescartarPlanilla {
  constructor(
    private readonly dependencias: Pick<
      DependenciasDePlanillas,
      'unidadDeTrabajo' | 'planillas' | 'consultas' | 'auditoria'
    >,
  ) {}

  /**
   * Borra una planilla en borrador (todavía sin recibos) con sus intervinientes y deja libres las novedades que hubiera
   * tomado. Queda en la auditoría con cómo estaba. Una calculada o aprobada se anula (PL-6), no se borra.
   * @throws RecursoNoEncontrado si no existe o el usuario no la ve.
   * @throws PlanillaNoEditable si no está en borrador.
   */
  ejecutar(operador: Operador, planillaId: string): Promise<void> {
    const { unidadDeTrabajo, planillas, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const planilla = await planillaExistente(planillas, planillaId);
      planilla.exigirBorrador();
      const anterior = await consultas.obtener(planillaId);
      await planillas.liberarNovedades(planillaId);
      await planillas.eliminar(planilla);
      await auditoria.registrar({
        recurso: RECURSO_DE_PLANILLAS,
        registroId: planillaId,
        accion: 'eliminar',
        anterior,
      });
    });
  }
}
