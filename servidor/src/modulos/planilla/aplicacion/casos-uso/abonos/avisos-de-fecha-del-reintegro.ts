import type { AbonoRegistrado } from '../../../dominio/abonos/abono.js';
import type { AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import type { RetencionesDeLaPlanilla } from '../../puertos/puertos-de-retenciones-de-la-planilla.js';

const SIN_FECHA: AvisoDePago = {
  codigo: 'reintegro_sin_fecha_en_la_planilla',
  detalle:
    'La planilla sin aprobar que llevaría este reintegro todavía no lo admite en su fecha: si al calcularla se lo ' +
    'avisa, anule el reintegro, apruebe y regístrelo después.',
};

/** El que va con la planilla se mide al registrarlo, sin bloquear (§43.16 F, 5b). */
export async function avisosDeFecha(
  retenciones: Pick<RetencionesDeLaPlanilla, 'noCabeEnSuPlanilla'>,
  { forma, descuentoId, montoCentavos }: AbonoRegistrado,
): Promise<AvisoDePago[]> {
  if (forma !== 'en_planilla') return [];
  return (await retenciones.noCabeEnSuPlanilla(descuentoId, montoCentavos)) ? [SIN_FECHA] : [];
}
