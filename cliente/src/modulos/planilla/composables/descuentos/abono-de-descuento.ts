import { sinMiles } from '@/modulos/core/utilidades/numero-escrito';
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
  /** Con Bancos activo el abono entra por depósito en una cuenta de la empresa. */
  porDeposito: boolean;
  cuentaBancariaId: string | null;
  referencia: string;
}

/** Quién mira: ver abonos pide ver el descuento y los montos; registrar y anular piden el permiso de abonar. */
export interface PermisosDeAbonos {
  verMontos: boolean;
  abonar: boolean;
  /** Con Bancos activo el dinero entra por depósito en una cuenta de la empresa. */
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

/** Se puede registrar un abono nuevo: descuento vigente con saldo y permiso. */
export function sePuedeAbonar(descuento: Descuento, permisos: PermisosDeAbonos): boolean {
  return (
    llevaAbonos(descuento, permisos) &&
    permisos.abonar &&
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
  porDeposito: false,
  cuentaBancariaId: null,
  referencia: '',
});

/** Cómo entra el dinero de un abono nuevo. */
export interface MedioDelAbono {
  porDeposito: boolean;
  /** La única cuenta, si hay una sola; con varias no se adivina. */
  cuentaBancariaId?: string | null;
}

/** Ventana abierta para el descuento; el motivo ya trae una frase corriente que se puede cambiar. */
export const abonoNuevo = (
  descuento: Descuento,
  persona: string,
  medio: MedioDelAbono = { porDeposito: false },
): EdicionDeAbono => ({
  ...abonoCerrado(),
  abierta: true,
  descuento,
  persona,
  motivo: medio.porDeposito ? 'Devolución depositada en el banco' : 'Devolución en efectivo',
  porDeposito: medio.porDeposito,
  cuentaBancariaId: medio.cuentaBancariaId || null,
});

/** Vale para toda forma de abono, el efectivo incluido (§37.11, decisión 4). */
export const AYUDA_PARA_NO_DESCONTAR_DOS_VECES =
  'Registre el abono antes de aprobar la próxima planilla para no descontarlo otra vez.';

const ES_DECIMAL = /^\d+(\.\d{1,2})?$/;
const montoDe = (texto: string): string => sinMiles(texto.trim());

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

/** En el depósito se pide la cuenta; en efectivo, quién lo recibió. */
function errorDelMedio(edicion: EdicionDeAbono): Record<string, string> {
  if (edicion.porDeposito) {
    return edicion.cuentaBancariaId
      ? {}
      : { cuentaBancariaId: 'Elija la cuenta de la empresa donde se depositó el abono.' };
  }
  const recibe = edicion.recibidoPor.trim();
  return recibe.length >= 3 && recibe.length <= 150
    ? {}
    : { recibidoPor: 'Escriba quién recibió el dinero (de 3 a 150 letras).' };
}

/** Errores que se ven sin el servidor; el servidor revisa lo de fondo (saldo, fecha, separación de funciones). */
export function erroresDeAbono(edicion: EdicionDeAbono): Record<string, string> {
  const errores: Record<string, string> = errorDelMedio(edicion);
  const monto = errorDelMonto(edicion);
  if (monto) errores.monto = monto;
  const motivo = edicion.motivo.trim();
  if (motivo.length < 10 || motivo.length > 300) errores.motivo = 'Escriba el motivo (de 10 a 300 letras).';
  return errores;
}

export const datosDelAbono = (edicion: EdicionDeAbono): DatosDeAbono => ({
  monto: montoDe(edicion.monto),
  fecha: textoONulo(edicion.fecha),
  motivo: edicion.motivo.trim(),
  ...(edicion.porDeposito
    ? {
        cuentaBancariaId: edicion.cuentaBancariaId ?? '',
        // Sin boleta la llave no viaja: el servidor no admite nulo.
        ...(edicion.referencia.trim() && { referencia: edicion.referencia.trim() }),
      }
    : { recibidoPor: edicion.recibidoPor.trim() }),
});

/** Qué pasó con el dinero, para el resumen que se confirma. */
function fraseDelDinero(edicion: EdicionDeAbono, cuenta: string): string {
  const monto = formatearMonto(montoDe(edicion.monto));
  if (!edicion.porDeposito) {
    return `Se registra que ${edicion.persona} devolvió ${monto} en efectivo, recibidos por ${edicion.recibidoPor.trim()}.`;
  }
  return `Se registra que ${edicion.persona} devolvió ${monto} con un depósito en ${cuenta}; se anota la nota de crédito en el libro de bancos.`;
}

/** Lo que se le dice a quien va a registrar el abono, con el saldo antes y después. */
export function resumenDelAbono(edicion: EdicionDeAbono, cuenta = 'la cuenta de la empresa'): string {
  const saldo = Number(edicion.descuento?.saldo ?? 0);
  const monto = Number(montoDe(edicion.monto));
  const termina = Math.round(monto * 100) === Math.round(saldo * 100);
  const partes = [
    fraseDelDinero(edicion, cuenta),
    `El saldo baja de ${formatearMonto(saldo)} a ${formatearMonto(Math.max(0, Math.round((saldo - monto) * 100) / 100))}.`,
    termina
      ? 'Con este abono se termina de pagar: el descuento se cierra sin perdonar nada.'
      : 'La planilla que ya esté calculada con este descuento debe volver a calcularse.',
    AYUDA_PARA_NO_DESCONTAR_DOS_VECES,
  ];
  if (!edicion.porDeposito)
    partes.push('Después podrá imprimir la constancia para que quien recibió el dinero la firme.');
  return partes.join(' ');
}

/** Cómo se dice por dónde entró un abono. */
const comoEntro = (abono: Abono): string => {
  if (abono.forma === 'deposito') return ' · depósito en el banco';
  return abono.recibidoPor ? ` · recibió ${abono.recibidoPor}` : '';
};

/** Lo que dice una fila de la lista de abonos: fecha, monto y cómo entró. */
export const textoDelAbono = (abono: Abono): string =>
  `${formatearFecha(abono.fecha)} · ${formatearMonto(abono.monto)}${comoEntro(abono)}`;

/** Los abonos vigentes primero por fecha, y los anulados al final. */
export const ordenarAbonos = (abonos: Abono[]): Abono[] =>
  [...abonos].sort(
    (a, b) =>
      Number(a.estado === 'anulado') - Number(b.estado === 'anulado') ||
      b.fecha.localeCompare(a.fecha) ||
      b.id.localeCompare(a.id),
  );

/** Lo que pasa al anular un abono; el movimiento del depósito solo se menciona si la empresa lleva bancos. */
export function avisoAlAnularAbono(conBancos: boolean): string {
  const deposito = conBancos ? ', si entró por depósito, se anula su movimiento en el banco' : '';
  return `El saldo vuelve a subir${deposito}. Si este abono había terminado el descuento, se reabre.`;
}
