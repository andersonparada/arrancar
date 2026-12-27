import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { AutorizacionDesactualizada } from '../../../dominio/embargos/errores-de-embargo.js';
import { PlanillaConDescuentosPorRevisar } from '../../../dominio/reintegros-sin-fecha.js';
import type { VistaDeMontos } from '../../dto/planilla.dto.js';
import type { RepositorioDeAutorizaciones } from '../../puertos/puertos-de-embargos.js';
import type { RetencionesDeLaPlanilla } from '../../puertos/puertos-de-retenciones-de-la-planilla.js';
import { exigirQueSigaDeMas, type DependenciasDeLoDeMas } from '../embargos/medir-lo-de-mas.js';

interface Dependencias {
  retenciones: RetencionesDeLaPlanilla;
}

/** El candado va antes de medir; la base vuelve a comprobarlo al aprobar. @throws PlanillaConDescuentosPorRevisar */
export async function exigirReintegrosConFecha(
  { retenciones }: Dependencias,
  { planillaId, vista }: { planillaId: string; vista: VistaDeMontos },
): Promise<void> {
  await retenciones.bloquear(planillaId);
  const personas = await retenciones.reintegrosSinFecha(planillaId);
  if (personas.length > 0) throw PlanillaConDescuentosPorRevisar.porReintegros(personas, vista.verEmbargos);
}

export type DependenciasDeRemedida = Dependencias &
  Omit<DependenciasDeLoDeMas, 'retenciones' | 'politicas'> & {
    loRetenido: DependenciasDeLoDeMas['retenciones'];
    politicasDeRetenciones: DependenciasDeLoDeMas['politicas'];
    autorizaciones: Pick<RepositorioDeAutorizaciones, 'obtener'>;
  };

/**
 * La devolución que va con la planilla y tiene una resolución posterior se mide otra vez: si ya no está de más, no se
 * aprueba. El rechazo no nombra el embargo. @throws PlanillaConDescuentosPorRevisar
 */
export async function exigirDevolucionesMedidas(
  dependencias: DependenciasDeRemedida,
  operador: Operador,
  planillaId: string,
): Promise<void> {
  const { loRetenido, politicasDeRetenciones, devoluciones, autorizaciones } = dependencias;
  const medir = { retenciones: loRetenido, politicas: politicasDeRetenciones, devoluciones };
  for (const id of await dependencias.retenciones.devolucionesPorMedirOtraVez(planillaId)) {
    try {
      await exigirQueSigaDeMas(medir, operador, (await autorizaciones.obtener(id))!);
    } catch (error) {
      if (!(error instanceof AutorizacionDesactualizada)) throw error;
      throw PlanillaConDescuentosPorRevisar.porDevolucion();
    }
  }
}

/** No se anula con una fecha que deje entregado más de lo retenido. @throws PlanillaConDescuentosPorRevisar */
export async function exigirFechaPosteriorALoEntregado(
  { retenciones }: Dependencias,
  { planillaId, fecha }: { planillaId: string; fecha: string },
): Promise<void> {
  await retenciones.bloquear(planillaId);
  const { fechaMinima, laLimita } = await retenciones.paraAnular(planillaId);
  if (laLimita && (fechaMinima === null || fecha < fechaMinima)) {
    throw PlanillaConDescuentosPorRevisar.alAnular(fechaMinima);
  }
}
