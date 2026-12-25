import { sinMiles } from '@/modulos/core/utilidades/numero-escrito';
import { textoONulo } from '@/modulos/core/utilidades/edicion';
import type {
  DatosDeAnticipo,
  DatosDePagoDeAnticipo,
  DatosDePlanDeAnticipo,
  FormaDePagoDeAnticipo,
} from '../../servicios/descuentos.tipos';
import type { ConstanciaDeEntrega } from '../../servicios/pagos.tipos';

/** Lo que se elige en la ventana: las formas del servidor o el dinero guardado, que allá es efectivo sin banco. */
export type FormaDeEntrega = FormaDePagoDeAnticipo | 'dinero_guardado';

export const esEnEfectivo = (forma: FormaDeEntrega): boolean =>
  forma === 'efectivo_sin_banco' || forma === 'dinero_guardado';

const formaDelServidor = (forma: FormaDeEntrega): FormaDePagoDeAnticipo =>
  forma === 'dinero_guardado' ? 'efectivo_sin_banco' : forma;

/** Cómo sale el dinero de un anticipo, tal como se escribe en la ventana. */
export interface EdicionDelPago {
  forma: FormaDeEntrega;
  /** Vacía: hoy. Nunca futura. */
  fecha: string;
  cuentaBancariaId: string | null;
  chequeraId: string | null;
  referencia: string;
  pagador: string;
  /** Con efectivo sin banco: si firmó o puso huella; vacía mientras no se elija. */
  constancia: ConstanciaDeEntrega | '';
}

/** Registrar un anticipo y, en el mismo paso, pagarlo. */
export interface EdicionDeAnticipo extends EdicionDelPago {
  abierta: boolean;
  trabajadorId: string | null;
  monto: string;
  /**
   * Cuánto se descuenta en cada planilla. Vacía: el monto se reparte en al menos cinco planillas (CT art. 99); solo se
   * descuenta en menos, o todo en la primera, si el trabajador lo pidió por escrito (`autorizacionEscrita`).
   */
  cuota: string;
  autorizacionEscrita: boolean;
  /** Vale del período (solo si la empresa los tiene activados): sin cuota. */
  valeDelPeriodo: boolean;
  /** Por qué lo registra y lo paga la misma persona (opcional). */
  motivo: string;
  /** Registrarlo sin medio de pago: queda por pagar y lo entrega otra persona con acceso a Bancos o a la caja. */
  paraQueOtroPague: boolean;
}

/** Pagar un anticipo que quedó por pagar. */
export interface EdicionDePagoDeAnticipo extends EdicionDelPago {
  abierta: boolean;
  /** El anticipo que se paga. */
  id: string | null;
  trabajadorNombre: string;
  monto: string;
  /** La cuota que ya fijó el servidor al registrarlo; vacía si no se conoce. */
  cuota: string;
}

/** Con qué medios tiene la empresa para elegir de dónde sale el dinero. */
export interface MediosDisponibles {
  bancosActivo: boolean;
  cuentas: number;
  chequeras: number;
  /** Puede entregar del dinero guardado de las ventas. */
  conDineroGuardado?: boolean;
}

/**
 * Las formas que se ofrecen: con Bancos activo, transferencia o cheque; sin Bancos, el efectivo sin banco (P-5). El
 * dinero guardado, con Bancos o sin él, va al final.
 */
export function formasDePagoDisponibles(bancosActivo: boolean, conLoGuardado = false): FormaDeEntrega[] {
  const propias: FormaDeEntrega[] = bancosActivo ? ['transferencia', 'cheque'] : ['efectivo_sin_banco'];
  return conLoGuardado ? [...propias, 'dinero_guardado'] : propias;
}

const sinMediosDeBanco = ({ bancosActivo, cuentas, chequeras }: MediosDisponibles): boolean =>
  bancosActivo && cuentas === 0 && chequeras === 0;

/** Con Bancos activo abre en transferencia (aunque no vea medios: la ventana avisa); sin Bancos, en efectivo sin banco. */
export function formaInicialDePago(medios: MediosDisponibles): FormaDeEntrega {
  if (sinMediosDeBanco(medios) && medios.conDineroGuardado) return 'dinero_guardado';
  return medios.bancosActivo ? 'transferencia' : 'efectivo_sin_banco';
}

/** Quien no tiene de dónde pagar (ni cuentas, ni chequeras, ni dinero guardado) abre listo para registrar sin medio. */
export const registraSinMedioPorOmision = (medios: MediosDisponibles): boolean =>
  sinMediosDeBanco(medios) && !medios.conDineroGuardado;

export const pagoVacio = (forma: FormaDeEntrega = 'transferencia'): EdicionDelPago => ({
  forma,
  fecha: '',
  cuentaBancariaId: null,
  chequeraId: null,
  referencia: '',
  pagador: '',
  constancia: '',
});

export const anticipoNuevo = (
  trabajadorId: string | null = null,
  forma: FormaDeEntrega = 'transferencia',
  paraQueOtroPague = false,
): EdicionDeAnticipo => ({
  ...pagoVacio(forma),
  abierta: true,
  trabajadorId,
  monto: '',
  cuota: '',
  autorizacionEscrita: false,
  valeDelPeriodo: false,
  motivo: '',
  paraQueOtroPague,
});

export const pagoNuevo = (
  datos: { id: string; trabajadorNombre: string; monto: string; cuota?: string },
  forma: FormaDeEntrega = 'transferencia',
): EdicionDePagoDeAnticipo => ({
  ...pagoVacio(forma),
  abierta: true,
  cuota: '',
  ...datos,
});

/** Lo que va al servidor de cómo sale el dinero: solo lo que la forma usa. */
export function datosDelPago(pago: EdicionDelPago, clave: string): DatosDePagoDeAnticipo {
  const enEfectivo = esEnEfectivo(pago.forma);
  return {
    fecha: textoONulo(pago.fecha),
    forma: formaDelServidor(pago.forma),
    cuentaBancariaId: pago.forma === 'transferencia' ? pago.cuentaBancariaId : null,
    chequeraId: pago.forma === 'cheque' ? pago.chequeraId : null,
    referencia: enEfectivo ? null : textoONulo(pago.referencia),
    pagador: enEfectivo ? textoONulo(pago.pagador) : null,
    ...(enEfectivo && pago.constancia ? { constancia: pago.constancia } : {}),
    ...(pago.forma === 'dinero_guardado' ? { delDineroGuardado: true } : {}),
    claveDeIdempotencia: clave,
  };
}

/** Sin medio: solo la clave del intento; el servidor lo deja por pagar y quien lo paga elige el medio. */
const datosSinMedio = (clave: string): Omit<DatosDePagoDeAnticipo, 'forma'> => ({
  fecha: null,
  cuentaBancariaId: null,
  chequeraId: null,
  referencia: null,
  pagador: null,
  claveDeIdempotencia: clave,
});

/** Cómo se descuenta: un vale no lleva cuota ni autorización, porque se cobra en la planilla de su período. */
const planElegido = (edicion: EdicionDeAnticipo) => ({
  cuota: edicion.valeDelPeriodo ? null : textoONulo(sinMiles(edicion.cuota)),
  porcentaje: null,
  autorizacionEscrita: !edicion.valeDelPeriodo && edicion.autorizacionEscrita,
  ...(edicion.valeDelPeriodo ? { valeDelPeriodo: true } : {}),
});

export const datosDelAnticipo = (edicion: EdicionDeAnticipo, clave: string): DatosDeAnticipo => ({
  ...(edicion.paraQueOtroPague ? datosSinMedio(clave) : datosDelPago(edicion, clave)),
  trabajadorId: edicion.trabajadorId ?? '',
  monto: sinMiles(edicion.monto.trim()),
  ...planElegido(edicion),
  motivo: textoONulo(edicion.motivo),
});

/** Lo que el servidor necesita para calcular el plan: monto, cuota y si la persona lo pidió por escrito. */
export const datosDelPlan = (edicion: EdicionDeAnticipo): DatosDePlanDeAnticipo => ({
  monto: sinMiles(edicion.monto.trim()),
  ...planElegido(edicion),
});

const ES_DECIMAL = /^\d+(\.\d{1,2})?$/;
const MONTO = 'Escriba un monto con hasta dos decimales, por ejemplo 500.00.';

/** Errores del medio de pago que se ven sin el servidor: falta la cuenta, la chequera o quién entrega el efectivo. */
export function erroresDelPago(pago: EdicionDelPago): Record<string, string> {
  if (pago.forma === 'transferencia' && !pago.cuentaBancariaId) {
    return { cuentaBancariaId: 'Elija la cuenta de la empresa de donde sale el anticipo.' };
  }
  if (pago.forma === 'cheque' && !pago.chequeraId) return { chequeraId: 'Elija la chequera del cheque.' };
  return esEnEfectivo(pago.forma) ? erroresDelEfectivo(pago) : {};
}

/** Sin banco, la constancia de quien recibe es el único control. */
function erroresDelEfectivo(pago: EdicionDelPago): Record<string, string> {
  const errores: Record<string, string> = {};
  if (!pago.pagador.trim()) errores.pagador = 'Escriba quién entrega el efectivo.';
  if (!pago.constancia) errores.constancia = 'Indique si la persona firmó o puso su huella al recibir.';
  return errores;
}

/** Un vale no lleva cuota; en los demás, si se escribe, debe ser un monto. */
function errorDeLaCuota(edicion: EdicionDeAnticipo): Record<string, string> {
  const cuota = edicion.valeDelPeriodo ? '' : sinMiles(edicion.cuota.trim());
  return cuota && (!ES_DECIMAL.test(cuota) || Number(cuota) <= 0) ? { cuota: MONTO } : {};
}

/** Errores por campo del anticipo; el servidor revisa lo de fondo (plazo, permisos, separación de funciones). */
export function erroresDeAnticipo(edicion: EdicionDeAnticipo): Record<string, string> {
  const errores: Record<string, string> = {};
  if (!edicion.trabajadorId) errores.trabajadorId = 'Elija la persona.';
  const monto = sinMiles(edicion.monto.trim());
  if (!ES_DECIMAL.test(monto) || Number(monto) <= 0) errores.monto = MONTO;
  Object.assign(errores, errorDeLaCuota(edicion));
  return { ...errores, ...(edicion.paraQueOtroPague ? {} : erroresDelPago(edicion)) };
}

/** Cuántas planillas llevaría descontarlo con esa cuota, para que el operador lo vea antes de guardar; `null` si no se sabe. */
export function planillasDelAnticipo(monto: string, cuota: string): number | null {
  const total = Number(sinMiles(monto));
  const parte = Number(sinMiles(cuota));
  if (!(total > 0) || !(parte > 0)) return null;
  return Math.ceil(Math.round(total * 100) / Math.round(parte * 100));
}
