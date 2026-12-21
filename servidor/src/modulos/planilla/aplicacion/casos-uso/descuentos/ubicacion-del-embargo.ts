import type { AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import { EmbargoActivoEnTerminacion, EmbargoConFechaFutura } from '../../../dominio/errores-de-embargo-tardio.js';
import { TrabajadorSinCondicionParaElDescuento } from '../../../dominio/errores-de-descuento.js';
import type { UbicacionDeDescuento } from '../../../dominio/descuento-programado.js';
import type { ConsultasDeDescuentos } from '../../puertos/puertos-de-descuentos.js';

/** Dónde queda un descuento y lo que hay que advertir al registrarlo. */
export interface UbicacionConAvisos {
  ubicacion: UbicacionDeDescuento;
  avisos: AvisoDePago[];
  /** El embargo se notificó con el finiquito aprobado sin pagar: queda anotado en la auditoría para el pago (PL-8b). */
  tardioSinPagar: boolean;
}

export const AVISO_DE_ORDEN_TRAS_APROBAR: AvisoDePago = {
  codigo: 'embargo_tras_aprobar_el_finiquito',
  detalle:
    'Si recibió una orden judicial después de aprobar, no pague: anule la aprobación y recalcule para que se retenga.',
};

/**
 * La ubicación de un descuento nuevo: la de la condición vigente en la fecha de inicio. Un embargo notificado después del
 * fin de la relación, mientras el finiquito no se haya pagado, toma la de la condición vigente a la fecha de fin: el
 * finiquito lo retiene porque el patrono responde por lo que debió retener (CT arts. 96 y 97; CPCyM, crédito embargado).
 * @throws TrabajadorSinCondicionParaElDescuento, EmbargoConFechaFutura o EmbargoActivoEnTerminacion.
 */
export async function ubicacionDelDescuento(
  consultas: ConsultasDeDescuentos,
  datos: { trabajadorId: string; fecha: string; esEmbargo: boolean; hoy: string },
): Promise<UbicacionConAvisos> {
  const { trabajadorId, fecha, esEmbargo, hoy } = datos;
  const normal = await consultas.ubicacionDelTrabajador(trabajadorId, fecha);
  if (normal !== null) return { ubicacion: normal, avisos: [], tardioSinPagar: false };
  if (!esEmbargo) throw new TrabajadorSinCondicionParaElDescuento();
  if (fecha > hoy) throw new EmbargoConFechaFutura();
  const terminada = await consultas.relacionTerminadaAntesDe(trabajadorId, fecha);
  if (terminada === null) throw new TrabajadorSinCondicionParaElDescuento();
  if (terminada.finiquito === 'pagado') throw new EmbargoActivoEnTerminacion();
  const tardioSinPagar = terminada.finiquito === 'aprobado_sin_pagar';
  return {
    ubicacion: terminada.ubicacion,
    avisos: tardioSinPagar ? [AVISO_DE_ORDEN_TRAS_APROBAR] : [],
    tardioSinPagar,
  };
}
