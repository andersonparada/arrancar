import type { LineaDeEventoDePlanilla } from '../../core/contratos/planilla.contratos.js';
import type { AvisoDePago } from './pagos/avisos-de-pago.js';

/** Las naturalezas que retienen para entregar a un tercero; el embargo de alimentos sale como judicial en el evento. */
const RETENCIONES = new Set(['embargo_judicial', 'prestamo_de_tercero', 'cuota_sindical', 'otro_descuento_voluntario']);

/**
 * Los avisos de lo retenido sin saber a quién se le debe entregar (A4): la planilla no se bloquea, porque la retención es
 * obligatoria aunque falte el dato (solo descuentos anteriores a que el beneficiario fuera obligatorio), pero el patrono, como depositario, debe poder probar a quién entregó (CT arts. 96 y 97). Sin cifras.
 */
export function avisosDeRetencionesSinBeneficiario(lineas: readonly LineaDeEventoDePlanilla[]): AvisoDePago[] {
  const sinBeneficiario = lineas.filter(
    (linea) => linea.tipo === 'descuento' && RETENCIONES.has(linea.naturaleza) && linea.beneficiarioTerceroId === null,
  );
  if (sinBeneficiario.length === 0) return [];
  return [
    {
      codigo: 'retencion_sin_beneficiario',
      detalle: `${sinBeneficiario.length} retención(es) no dicen a quién se entregan: corrija el beneficiario antes de aprobar (si ya se descontó en otra planilla, todavía no se puede)`,
    },
  ];
}
