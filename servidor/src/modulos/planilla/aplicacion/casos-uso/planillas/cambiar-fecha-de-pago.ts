import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { proyectarMontosDePlanilla, type PlanillaDto, type VistaDeMontos } from '../../dto/planilla.dto.js';
import {
  planillaParaModificar,
  RECURSO_DE_PLANILLAS,
  type DependenciasDePlanillas,
} from './dependencias-de-planillas.js';

export interface CambioDeFechaDePago {
  planillaId: string;
  fechaDePago: string;
  vista: VistaDeMontos;
}

export class CambiarFechaDePago {
  constructor(
    private readonly dependencias: Pick<
      DependenciasDePlanillas,
      'unidadDeTrabajo' | 'planillas' | 'consultas' | 'auditoria'
    >,
  ) {}

  /**
   * Cambia la fecha de pago de una planilla de vacaciones en borrador (la de devengo y el mes del IGSS la siguen), sin
   * descartarla. Queda en la auditoría como `corregir` con la planilla como estaba.
   * @throws RecursoNoEncontrado, PlanillaNoEditable o PlanillaInvalida.
   */
  ejecutar(operador: Operador, { planillaId, fechaDePago, vista }: CambioDeFechaDePago): Promise<PlanillaDto> {
    const { unidadDeTrabajo, planillas, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const planilla = await planillaParaModificar(planillas, planillaId);
      const anterior = await consultas.obtener(planillaId);
      planilla.cambiarFechaDePago(fechaDePago);
      await planillas.guardar(planilla);
      await auditoria.registrar({
        recurso: RECURSO_DE_PLANILLAS,
        registroId: planillaId,
        accion: 'corregir',
        anterior,
        motivo: 'Cambio de la fecha de pago',
      });
      return proyectarMontosDePlanilla(await consultas.obtener(planillaId), vista);
    });
  }
}
