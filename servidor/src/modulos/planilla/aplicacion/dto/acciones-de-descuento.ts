import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { esCondonable } from '../../dominio/datos-de-descuento.js';
import type { DescuentoDto } from './descuento.dto.js';

export type AccionDeDescuento = 'corregir' | 'terminar' | 'anular' | 'pagar' | 'registrar_otro';

/** Una acción que tiene sentido hoy para el descuento y, si algo la impide, por qué. Los permisos se revisan aparte. */
export interface AccionPosible {
  accion: AccionDeDescuento;
  bloqueo: string | null;
}

const PAGADO_NO_SE_CORRIGE = 'Un anticipo ya pagado no se corrige: anúlelo o termínelo.';
const REINTEGRO_PENDIENTE = 'Tiene un reintegro por pagar: páguelo o anúlelo primero.';
const APLICADO_EN_PLANILLA = 'Ya se descontó en una planilla: termínelo en vez de anularlo.';
const CON_MOVIMIENTOS = 'Tiene abonos o reintegros: anúlelos primero.';
const ASIGNADO_A_UN_RETIRO = 'Está asignado a un retiro: quítelo de ahí primero.';

const hay = (monto: string | null | undefined): boolean => aCentavos(monto ?? '0') > 0;

/** El primer motivo que se cumple, o `null` si nada lo impide. */
const primerBloqueo = (...casos: [boolean, string][]): string | null => casos.find(([cumple]) => cumple)?.[1] ?? null;

function bloqueoDeAnular(descuento: DescuentoDto): string | null {
  const conMovimientos = descuento.movimientoId !== null && (hay(descuento.abonado) || hay(descuento.reintegrado));
  return primerBloqueo(
    [descuento.entregaPendiente === true, ASIGNADO_A_UN_RETIRO],
    [hay(descuento.descontado), APLICADO_EN_PLANILLA],
    [hay(descuento.reintegradoPorPagar), REINTEGRO_PENDIENTE],
    [conMovimientos, CON_MOVIMIENTOS],
  );
}

function accionesDelVigente(descuento: DescuentoDto): AccionPosible[] {
  const reintegroPendiente = esCondonable(descuento.clase) && hay(descuento.reintegradoPorPagar);
  return [
    { accion: 'corregir', bloqueo: descuento.formaDePago === null ? null : PAGADO_NO_SE_CORRIGE },
    { accion: 'terminar', bloqueo: reintegroPendiente ? REINTEGRO_PENDIENTE : null },
    { accion: 'anular', bloqueo: bloqueoDeAnular(descuento) },
  ];
}

/**
 * Las acciones que el estado deja intentar (§37.18, k). Se calculan con las cifras completas, antes de ocultar montos; el
 * motivo nunca lleva cifras, y un embargo solo llega aquí para quien ve embargos.
 */
export function accionesDelDescuento(descuento: DescuentoDto): AccionPosible[] {
  const asignado = descuento.entregaPendiente === true ? ASIGNADO_A_UN_RETIRO : null;
  if (descuento.estado === 'vigente') return accionesDelVigente(descuento);
  if (descuento.estado === 'por_pagar') {
    return [
      { accion: 'pagar', bloqueo: asignado },
      { accion: 'anular', bloqueo: bloqueoDeAnular(descuento) },
    ];
  }
  return [{ accion: 'registrar_otro', bloqueo: null }];
}

export const conAcciones = (descuento: DescuentoDto): DescuentoDto => ({
  ...descuento,
  acciones: accionesDelDescuento(descuento),
});
