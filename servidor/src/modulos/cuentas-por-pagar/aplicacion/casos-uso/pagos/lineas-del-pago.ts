import { enQuetzales, type MonedaDelPago } from '../../../dominio/moneda-del-pago.js';
import { exigirCargosEnQuetzales } from '../../../dominio/reglas-de-moneda-del-pago.js';
import type { LineaDePagoNueva } from '../../puertos/puertos-de-pagos.js';
import type { LineaConRetencion } from './avisos-del-pago.js';
import type { LineaRevisada } from './dependencias-de-pagos.js';

/**
 * La moneda del pago: la que resolvió el caso de uso o, sin ella, quetzales (el efectivo y el cheque de apertura no cruzan
 * ni admiten cargos extranjeros).
 * @throws FormaDePagoSoloEnQuetzales
 */
export function monedaDelPago(resuelta: MonedaDelPago | undefined, lineas: readonly LineaRevisada[]): MonedaDelPago {
  if (resuelta) return resuelta;
  exigirCargosEnQuetzales(
    'Este pago',
    lineas.map(({ fila }) => fila.documento.moneda),
  );
  return enQuetzales(lineas.map(({ montoCentavos }) => montoCentavos));
}

/** La línea tal como se guarda: su cargo y contraseña, lo que paga y su retención. */
export const lineaNueva = ({
  fila,
  contrasena,
  montoCentavos,
  montoPagadoCentavos,
  montoEnQuetzalesCentavos,
  retencionDescontadaCentavos,
}: LineaConRetencion): LineaDePagoNueva => ({
  cargoId: fila.documento.id,
  contrasenaId: contrasena.id,
  montoCentavos,
  moneda: fila.documento.moneda,
  montoPagadoCentavos,
  montoEnQuetzalesCentavos,
  retencionDescontadaCentavos,
});
