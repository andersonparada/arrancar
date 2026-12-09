import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  proyectarMontosDePlanilla,
  type FiltroDePlanillas,
  type PlanillaDto,
  type VistaDeMontos,
} from '../../dto/planilla.dto.js';
import type { DependenciasDePlanillas } from './dependencias-de-planillas.js';

export class ListarPlanillas {
  constructor(private readonly dependencias: Pick<DependenciasDePlanillas, 'unidadDeTrabajo' | 'consultas'>) {}

  /** Las planillas de los grupos que el usuario ve, de la más reciente a la más antigua; sin totales si no ve montos. */
  ejecutar(
    operador: Operador,
    { filtro, vista }: { filtro: FiltroDePlanillas; vista: VistaDeMontos },
  ): Promise<PlanillaDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () =>
      (await consultas.listar(filtro)).map((planilla) => proyectarMontosDePlanilla(planilla, vista)),
    );
  }
}

export class ObtenerPlanilla {
  constructor(private readonly dependencias: Pick<DependenciasDePlanillas, 'unidadDeTrabajo' | 'consultas'>) {}

  /** @throws RecursoNoEncontrado si no existe o el usuario no la ve. */
  ejecutar(
    operador: Operador,
    { planillaId, vista }: { planillaId: string; vista: VistaDeMontos },
  ): Promise<PlanillaDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () =>
      proyectarMontosDePlanilla(await consultas.obtener(planillaId), vista),
    );
  }
}
