/** La ventana para decir qué pasó con algo previsto: ya se hizo, se mueve o no se va a hacer. Sin Vue. */
import { formatearMes, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { AccionDeMarca, PendienteDeDinero, SolicitudDeMarca } from '../../servicios/dinero.api';
import { mesesDe, opcionesDeMeses, sumarMeses } from '../presupuestos/meses';
import { aCentavos } from '../presupuestos/montos';

/** Lo que se sabe del renglón al marcarlo. */
export interface Marcable extends PendienteDeDinero {
  esIngreso: boolean;
}

export interface EdicionDeMarca {
  pendiente: Marcable | null;
  accion: AccionDeMarca;
  monto: string;
  mesNuevo: string;
  /** Una por ventana abierta: repetir el envío no marca dos veces. */
  clave: string;
}

export const mesActualDe = (hoy: string) => `${hoy.slice(0, 7)}-01`;

export const marcaNueva = (
  pendiente: Marcable | null = null,
  hoy = '2000-01-01',
  accion: AccionDeMarca = 'ya_se_hizo',
): EdicionDeMarca => ({
  pendiente,
  accion,
  monto: pendiente?.sinIva ?? '',
  mesNuevo: sumarMeses(mesActualDe(hoy), 1),
  clave: crypto.randomUUID(),
});

export const opcionesDeAccion = (esIngreso: boolean): { valor: AccionDeMarca; texto: string }[] => [
  { valor: 'ya_se_hizo', texto: esIngreso ? 'Ya lo recibí' : 'Ya lo hice o lo pagué' },
  { valor: 'mover', texto: 'Será en otro mes' },
  { valor: 'quitar', texto: esIngreso ? 'No me va a entrar' : 'No lo voy a gastar' },
];

/** Los meses a los que se puede mover: este y los dos años siguientes, sin el que ya tiene. */
export const mesesParaMover = (hoy: string, mesDeOrigen: string) =>
  opcionesDeMeses(mesesDe(mesActualDe(hoy), 25).filter((mes) => mes !== mesDeOrigen));

/** Qué va a pasar, dicho antes de guardar. */
export function consecuencia({ accion, mesNuevo }: EdicionDeMarca, esIngreso: boolean, conVentas: boolean): string[] {
  if (accion === 'mover') return [`Sigue pendiente: se contará en ${formatearMes(mesNuevo)}.`];
  if (accion === 'quitar') return ['Deja de contarse. El presupuesto no cambia y puede deshacerlo.'];
  if (!esIngreso) {
    return [
      'Deja de restarse. Úselo si el dinero ya salió y no hay un documento anotado.',
      'Si después anota el documento, vale o cheque de esto mismo, descontará otra vez: entonces deshaga esta marca.',
    ];
  }
  const impuesto = conVentas
    ? 'El impuesto se calcula con la factura o el documento de la venta.'
    : 'Su impuesto, si le toca, se sigue calculando.';
  return ['Deja de esperarse y no se suma: el saldo de hoy ya debe tenerlo.', impuesto];
}

/** Lo que dice el botón de guardar, con el monto. */
export function resumenDeMarca({ accion, monto, pendiente, mesNuevo }: EdicionDeMarca): string {
  const cuanto = `${formatearMonto(monto || '0')} de ${pendiente?.rubro ?? ''}`;
  if (accion === 'mover') return `Mover ${cuanto} a ${formatearMes(mesNuevo)}`;
  return accion === 'quitar' ? `Quitar ${cuanto}` : `Marcar como hecho ${cuanto}`;
}

/** Todo lo que falta no lleva monto: el servidor toma lo que haya en ese momento. */
function montoEscrito(monto: string, sinIva: string): string | null {
  const escrito = monto.trim();
  if (!escrito || aCentavos(escrito) === aCentavos(sinIva)) return null;
  return escrito;
}

export function solicitudDeMarca({ pendiente, accion, monto, mesNuevo, clave }: EdicionDeMarca): SolicitudDeMarca {
  const { renglonId, mes, sinIva } = pendiente!;
  return {
    renglonId,
    accion,
    mes,
    monto: montoEscrito(monto, sinIva),
    mesNuevo: accion === 'mover' ? mesNuevo : null,
    claveDeIdempotencia: clave,
  };
}
