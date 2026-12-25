import type { AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import { avisosDeReintegrosSinFecha } from '../../../dominio/reintegros-sin-fecha.js';
import type { CierreDeDescuentos } from '../../puertos/puertos-de-descuentos.js';
import type { RetencionesDeLaPlanilla } from '../../puertos/puertos-de-retenciones-de-la-planilla.js';
import { avisosDeLevantamientos } from './avisos-de-levantamiento.js';

/** Lo que conviene revisar de una planilla sin aprobar: levantamientos y reintegros que no caben en su fecha. */
export async function avisosDeRevision(
  dependencias: { descuentos: CierreDeDescuentos; retenciones: Pick<RetencionesDeLaPlanilla, 'reintegrosSinFecha'> },
  consulta: { planillaId: string; hoy: string; verEmbargos: boolean | undefined },
): Promise<AvisoDePago[]> {
  const levantamientos = await avisosDeLevantamientos(dependencias.descuentos, consulta);
  const sinFecha = await dependencias.retenciones.reintegrosSinFecha(consulta.planillaId);
  const reintegros = avisosDeReintegrosSinFecha(sinFecha, consulta.verEmbargos);
  // El texto neutro no se repite.
  return [...levantamientos, ...reintegros.filter(({ codigo }) => levantamientos.every((a) => a.codigo !== codigo))];
}
