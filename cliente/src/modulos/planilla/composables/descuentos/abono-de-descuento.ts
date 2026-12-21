import { textoONulo } from '@/modulos/core/utilidades/edicion';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Abono, DatosDeAbono, Descuento } from '../../servicios/descuentos.tipos';

/** Lo que se escribe al registrar un abono, como texto. */
export interface EdicionDeAbono {
  abierta: boolean;
  descuento: Descuento | null;
  persona: string;
  monto: string;
  /** Vacía: hoy. Nunca futura. */
  fecha: string;
  recibidoPor: string;
  motivo: string;
}

/** Quién mira: ver abonos pide ver el descuento y los montos; registrar y anular piden el permiso de abonar. */
export interface PermisosDeAbonos {
  verMontos: boolean;
  abonar: boolean;
  /** Con Bancos activo el abono en efectivo no se registra: el servidor lo rechaza (el depósito llega en otro paso). */
  bancosActivo: boolean;
}

const ABONABLES = ['anticipo', 'deuda_con_el_patrono'];

/** Los anticipos y las deudas con el patrono con monto total tienen abonos; el servidor decide el resto. */
export const llevaAbonos = (descuento: Descuento, permisos: PermisosDeAbonos): boolean =>
  permisos.verMontos && ABONABLES.includes(descuento.clase) && descuento.montoTotal !== null;

/** «Abonos» se ofrece en los descuentos vigentes y en los terminados que recibieron abonos. */
export function verAbonosDe(descuento: Descuento, permisos: PermisosDeAbonos): boolean {
  if (!llevaAbonos(descuento, permisos)) return false;
  const conAbonos = Number(descuento.abonado ?? 0) > 0;
  return descuento.estado === 'vigente' || (descuento.estado === 'terminado' && conAbonos);
}

/** Se puede registrar un abono nuevo: descuento vigente con saldo, permiso, y sin Bancos activo. */
export function sePuedeAbonar(descuento: Descuento, permisos: PermisosDeAbonos): boolean {
  return (
    llevaAbonos(descuento, permisos) &&
    permisos.abonar &&
    !permisos.bancosActivo &&
    descuento.estado === 'vigente' &&
    Number(descuento.saldo ?? 0) > 0
  );
}

export const abonoCerrado = (): EdicionDeAbono => ({
  abierta: false,
  descuento: null,
  persona: '',
  monto: '',
  fecha: '',
  recibidoPor: '',
  motivo: '',
});

/** Ventana abierta para el descuento; el motivo ya trae una frase corriente que se puede cambiar. */
export const abonoNuevo = (descuento: Descuento, persona: string): EdicionDeAbono => ({
  ...abonoCerrado(),
  abierta: true,
  descuento,
  persona,
  motivo: 'Devolución en efectivo',
});

/** Vale para toda forma de abono, el efectivo incluido (§37.11, decisión 4). */
export const AYUDA_PARA_NO_DESCONTAR_DOS_VECES =
  'Registre el abono antes de aprobar la próxima planilla para no descontarlo otra vez.';

const ES_DECIMAL = /^\d+(\.\d{1,2})?$/;
const montoDe = (texto: string): string => texto.trim().replace(',', '.');

/** El abono no puede pasar del saldo: es un tope duro (si cobrara de más sería un descuento indebido). */
function excedeElSaldo(edicion: EdicionDeAbono, monto: string): boolean {
  const saldo = edicion.descuento?.saldo;
  return typeof saldo === 'string' && Math.round(Number(monto) * 100) > Math.round(Number(saldo) * 100);
}

const ERROR_DE_MONTO = 'Escriba cuánto devolvió, con hasta dos decimales, por ejemplo 150.00.';

function errorDelMonto(edicion: EdicionDeAbono): string | null {
  const monto = montoDe(edicion.monto);
  if (!ES_DECIMAL.test(monto) || Number(monto) <= 0) return ERROR_DE_MONTO;
  if (!excedeElSaldo(edicion, monto)) return null;
  return `Es más de lo que debe: el saldo es ${formatearMonto(edicion.descuento?.saldo)}. Escriba ese monto o menos; si devolvió más, es un reintegro, no un abono.`;
}

/** Errores que se ven sin el servidor; el servidor revisa lo de fondo (saldo, fecha, separación de funciones). */
export function erroresDeAbono(edicion: EdicionDeAbono): Record<string, string> {
  const errores: Record<string, string> = {};
  const monto = errorDelMonto(edicion);
  if (monto) errores.monto = monto;
  const recibe = edicion.recibidoPor.trim();
  if (recibe.length < 3 || recibe.length > 150)
    errores.recibidoPor = 'Escriba quién recibió el dinero (de 3 a 150 letras).';
  const motivo = edicion.motivo.trim();
  if (motivo.length < 10 || motivo.length > 300) errores.motivo = 'Escriba el motivo (de 10 a 300 letras).';
  return errores;
}

export const datosDelAbono = (edicion: EdicionDeAbono): DatosDeAbono => ({
  monto: montoDe(edicion.monto),
  fecha: textoONulo(edicion.fecha),
  recibidoPor: edicion.recibidoPor.trim(),
  motivo: edicion.motivo.trim(),
});

/** Lo que se le dice a quien va a registrar el abono, con el saldo antes y después. */
export function resumenDelAbono(edicion: EdicionDeAbono): string {
  const saldo = Number(edicion.descuento?.saldo ?? 0);
  const monto = Number(montoDe(edicion.monto));
  const partes = [
    `Se registra que ${edicion.persona} devolvió ${formatearMonto(montoDe(edicion.monto))} en efectivo, recibidos por ${edicion.recibidoPor.trim()}.`,
    `El saldo baja de ${formatearMonto(saldo)} a ${formatearMonto(Math.max(0, Math.round((saldo - monto) * 100) / 100))}.`,
  ];
  if (Math.round(monto * 100) === Math.round(saldo * 100)) {
    partes.push('Con este abono se termina de pagar: el descuento se cierra sin perdonar nada.');
  } else {
    partes.push('La planilla que ya esté calculada con este descuento debe volver a calcularse.');
  }
  partes.push(AYUDA_PARA_NO_DESCONTAR_DOS_VECES);
  partes.push('Después podrá imprimir la constancia para que quien recibió el dinero la firme.');
  return partes.join(' ');
}

/** Lo que dice una fila de la lista de abonos: fecha, monto y quién recibió. */
export function textoDelAbono(abono: Abono): string {
  const quien = abono.recibidoPor ? ` · recibió ${abono.recibidoPor}` : '';
  return `${formatearFecha(abono.fecha)} · ${formatearMonto(abono.monto)}${quien}`;
}

/** Los abonos vigentes primero por fecha, y los anulados al final. */
export const ordenarAbonos = (abonos: Abono[]): Abono[] =>
  [...abonos].sort(
    (a, b) =>
      Number(a.estado === 'anulado') - Number(b.estado === 'anulado') ||
      b.fecha.localeCompare(a.fecha) ||
      b.id.localeCompare(a.id),
  );
