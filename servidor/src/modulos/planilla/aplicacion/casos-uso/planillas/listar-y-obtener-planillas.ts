import type { RetencionesDeLaPlanilla } from '../../puertos/puertos-de-retenciones-de-la-planilla.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  proyectarMontosDePlanilla,
  type FiltroDePlanillas,
  type PlanillaDto,
  type VistaDeMontos,
} from '../../dto/planilla.dto.js';
import type { AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import type { CierreDeDescuentos } from '../../puertos/puertos-de-descuentos.js';
import { avisosDeSiembrasCerradas } from '../../../dominio/avisos-de-siembras-cerradas.js';
import type { CostoEnCultivos } from '../../puertos/costo-en-cultivos.js';
import { avisosDeRevision } from './avisos-de-revision.js';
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
  constructor(
    private readonly dependencias: Pick<DependenciasDePlanillas, 'unidadDeTrabajo' | 'consultas' | 'reloj'> & {
      descuentos: CierreDeDescuentos;
      retenciones: RetencionesDeLaPlanilla;
      costoEnCultivos: CostoEnCultivos;
    },
  ) {}

  /**
   * La planilla y sus `advertencias`, si hay: mientras está calculada, lo que conviene revisar antes de aprobarla; ya
   * aprobada o pagada, la mano de obra que no entró al costo de una siembra cerrada.
   * @throws RecursoNoEncontrado si no existe o el usuario no la ve.
   */
  ejecutar(
    operador: Operador,
    { planillaId, vista }: { planillaId: string; vista: VistaDeMontos },
  ): Promise<PlanillaDto & { advertencias?: AvisoDePago[] }> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const planilla = proyectarMontosDePlanilla(await consultas.obtener(planillaId), vista);
      const advertencias = await this.advertenciasDe(operador, planilla, vista);
      return advertencias.length > 0 ? { ...planilla, advertencias } : planilla;
    });
  }

  private async advertenciasDe(operador: Operador, planilla: PlanillaDto, vista: VistaDeMontos) {
    const { reloj, costoEnCultivos } = this.dependencias;
    if (planilla.estado === 'calculada') {
      const consulta = { planillaId: planilla.id, verEmbargos: vista.verEmbargos, hoy: await reloj.hoy(operador) };
      return avisosDeRevision(this.dependencias, consulta);
    }
    const conCosto = planilla.estado === 'aprobada' || planilla.estado === 'pagada';
    if (!conCosto || !(await costoEnCultivos.activo(operador))) return [];
    return avisosDeSiembrasCerradas(await costoEnCultivos.siembrasCerradas(operador, planilla.id));
  }
}
