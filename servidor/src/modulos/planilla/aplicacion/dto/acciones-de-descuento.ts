import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { esCondonable } from '../../dominio/datos-de-descuento.js';
import { ANTICIPO_PAGADO_NO_SE_CORRIGE, textoDeYaDescontado } from '../../dominio/textos-de-descuento.js';
import type { DescuentoDto } from './descuento.dto.js';

export type AccionDeDescuento = 'corregir' | 'terminar' | 'anular' | 'pagar' | 'registrar_otro';

/** Una acción que tiene sentido hoy para el descuento y, si algo la impide, por qué. Los permisos se revisan aparte. */
export interface AccionPosible {
  accion: AccionDeDescuento;
  bloqueo: string | null;
}

const PAGADO_DE_UN_RETIRO =
  'Este anticipo se entregó con el efectivo de un retiro. Anularlo le perdona el saldo a la persona; no mueve el banco ni ' +
  'devuelve efectivo. Si no recibió el dinero, no lo anule ni lo termine: deposite ese efectivo aparte de lo que sobró del ' +
  'retiro y regístrelo en "Abonos", con el motivo "Efectivo no entregado". Si ya se le descontó algo, devuélvaselo antes';
const CON_CONDONACION = 'Tiene una condonación vigente: anúlela primero';
const REINTEGRO_PENDIENTE = 'Tiene un reintegro por pagar: páguelo o anúlelo primero.';
const CON_MOVIMIENTOS = 'Tiene abonos o reintegros: anúlelos primero.';
const ASIGNADO_A_UN_RETIRO = 'Está asignado a un retiro: quítelo de ahí primero.';

const hay = (monto: string | null | undefined): boolean => aCentavos(monto ?? '0') > 0;

/** El primer motivo que se cumple, o `null` si nada lo impide. */
const primerBloqueo = (...casos: [boolean, string][]): string | null => casos.find(([cumple]) => cumple)?.[1] ?? null;

function bloqueoDeAnular(descuento: DescuentoDto): string | null {
  const conMovimientos = descuento.movimientoId !== null && (hay(descuento.abonado) || hay(descuento.reintegrado));
  const porBancos = descuento.clase === 'anticipo' && descuento.movimientoId !== null;
  return primerBloqueo(
    [descuento.entregaPendiente === true, ASIGNADO_A_UN_RETIRO],
    [descuento.aplicado === true, textoDeYaDescontado(descuento.clase)],
    [hay(descuento.reintegradoPorPagar), REINTEGRO_PENDIENTE],
    [porBancos && descuento.condonado === true, CON_CONDONACION],
    [conMovimientos, CON_MOVIMIENTOS],
  );
}

function bloqueoDeCorregir({ formaDePago, aplicado, clase }: DescuentoDto): string | null {
  if (formaDePago === null) return aplicado === true ? textoDeYaDescontado(clase) : null;
  return formaDePago === 'efectivo_de_retiro' ? PAGADO_DE_UN_RETIRO : ANTICIPO_PAGADO_NO_SE_CORRIGE;
}

function accionesDelVigente(descuento: DescuentoDto): AccionPosible[] {
  const reintegroPendiente = esCondonable(descuento.clase) && hay(descuento.reintegradoPorPagar);
  return [
    { accion: 'corregir', bloqueo: bloqueoDeCorregir(descuento) },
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
