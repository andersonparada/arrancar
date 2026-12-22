import { MontoDelCierreSinPermiso } from '../../../dominio/errores-de-cierres.js';
import type { SolicitudDeCierre } from '../../dto/cierre.dto.js';

/**
 * Sin `cultivos.costos.ver` no se puede fijar el dinero del cierre: ni el valor con que se devenga la renta ni el precio
 * en finca. Se aplican solas las reglas acordadas (el último devengo o el precio de referencia; el precio del catálogo).
 * Bajar la cantidad de la renta, con su motivo, solo pide `cultivos.ciclos.cerrar`.
 * @throws MontoDelCierreSinPermiso si los manda.
 */
export function exigirMontosPermitidos(solicitud: SolicitudDeCierre, verCostos: boolean): void {
  if (verCostos) return;
  const conValor = (solicitud.ajustesDeRenta ?? []).some((ajuste) => ajuste.valorUnitario !== undefined);
  if (conValor || (solicitud.preciosEnFinca ?? []).length > 0) throw new MontoDelCierreSinPermiso();
}
