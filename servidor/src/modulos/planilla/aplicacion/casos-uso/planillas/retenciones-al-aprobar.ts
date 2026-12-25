import { PlanillaConDescuentosPorRevisar } from '../../../dominio/reintegros-sin-fecha.js';
import type { VistaDeMontos } from '../../dto/planilla.dto.js';
import type { RetencionesDeLaPlanilla } from '../../puertos/puertos-de-retenciones-de-la-planilla.js';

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
