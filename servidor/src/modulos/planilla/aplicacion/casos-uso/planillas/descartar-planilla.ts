import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { exigirAlcanceCompleto, type DependenciasDeCalculo } from './dependencias-de-calculo.js';
import {
  planillaParaModificar,
  RECURSO_DE_PLANILLAS,
  type DependenciasDePlanillas,
} from './dependencias-de-planillas.js';

export class DescartarPlanilla {
  constructor(
    private readonly dependencias: Pick<
      DependenciasDePlanillas,
      'unidadDeTrabajo' | 'planillas' | 'consultas' | 'auditoria'
    > &
      Pick<DependenciasDeCalculo, 'aprobacion'>,
  ) {}

  /**
   * Borra una planilla en borrador o calculada (con sus recibos, costos e intervinientes) y deja libres las novedades que
   * hubiera tomado. Queda en la auditoría con cómo estaba. Una aprobada se anula, no se borra.
   * @throws RecursoNoEncontrado si no existe o el usuario no la ve.
   * @throws PlanillaNoEditable si ya está aprobada, pagada o anulada.
   * @throws PlanillaFueraDeAlcance si está calculada y el usuario no ve todos sus recibos.
   */
  ejecutar(operador: Operador, planillaId: string): Promise<void> {
    const { unidadDeTrabajo, planillas, consultas, auditoria, aprobacion } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const planilla = await planillaParaModificar(planillas, planillaId);
      planilla.exigirCalculable();
      await exigirAlcanceCompleto(aprobacion, planillaId);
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
