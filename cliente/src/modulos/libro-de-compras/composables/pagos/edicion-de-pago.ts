import { textoONulo } from '@/modulos/core/utilidades/edicion';
import type {
  DatosDelPago,
  FormaDeAclarar,
  FormaDePago,
  ImpuestoRetenido,
  MedioDelTercero,
  OrigenDelEfectivo,
  RespuestaDelDinero,
  RespuestaDePago,
  TratoDeLaRetencion,
} from '../../servicios/pagos.api';
import { preguntaDeDondeSalio, type GuardadoDelPago } from './dinero-guardado-del-pago';

/** Las preguntas del pago tal como se van contestando; nada viene contestado salvo la retención completa. */
export interface EdicionDePago {
  situacion: 'pagada' | 'pendiente' | null;
  forma: FormaDePago | 'contador' | null;
  /** Vacía: la de la factura (al registrar) u hoy (al devolver). */
  fecha: string;
  /** «No le retuve»: lo retenido en la factura que en realidad se entregó. */
  sinRetener: ImpuestoRetenido[];
  noRetuve: boolean;
  tratoDeLaRetencion: TratoDeLaRetencion | null;
  movimientoBancarioId: string | null;
  medioDelTercero: MedioDelTercero | null;
  /** «¿De dónde salió?» el efectivo; nada marcado de antemano. */
  origenDelEfectivo: OrigenDelEfectivo | null;
  observacion: string;
}

export const edicionDePagoVacia = (cambios: Partial<EdicionDePago> = {}): EdicionDePago => ({
  situacion: null,
  forma: null,
  fecha: '',
  sinRetener: [],
  noRetuve: false,
  tratoDeLaRetencion: null,
  movimientoBancarioId: null,
  medioDelTercero: null,
  origenDelEfectivo: null,
  observacion: '',
  ...cambios,
});

const retencionesNoPracticadas = (edicion: EdicionDePago, retenidos: readonly ImpuestoRetenido[]) => {
  if (!edicion.noRetuve) return [];
  return retenidos.length === 1 ? [...retenidos] : edicion.sinRetener.filter((i) => retenidos.includes(i));
};

/** «¿De dónde salió?» solo viaja con el efectivo y si se contestó. */
const origenEscogido = (forma: string, { origenDelEfectivo }: EdicionDePago) =>
  forma === 'efectivo' && origenDelEfectivo ? { origenDelEfectivo } : {};

/** Los datos del pago para el servidor; lo que no aplica a la forma escogida no se manda. */
export function datosDelPago(edicion: EdicionDePago, retenidos: readonly ImpuestoRetenido[] = []): DatosDelPago {
  const forma = (edicion.forma === 'contador' ? 'por_aclarar' : edicion.forma) ?? 'por_aclarar';
  const sinRetener = retencionesNoPracticadas(edicion, retenidos);
  return {
    forma,
    fecha: textoONulo(edicion.fecha),
    sinRetener,
    tratoDeLaRetencion: sinRetener.length ? edicion.tratoDeLaRetencion : null,
    movimientoBancarioId: forma === 'banco' ? edicion.movimientoBancarioId : null,
    medioDelTercero: forma === 'propietario' ? edicion.medioDelTercero : null,
    ...origenEscogido(forma, edicion),
    observacion: textoONulo(edicion.observacion),
  };
}

/** «¿Ya se pagó?» para el servidor; `null` mientras no se haya contestado. */
export function respuestaDePago(
  edicion: EdicionDePago,
  retenidos: readonly ImpuestoRetenido[] = [],
): RespuestaDePago | null {
  if (edicion.situacion === 'pendiente') return { situacion: 'pendiente' };
  if (edicion.situacion !== 'pagada' || !edicion.forma) return null;
  return { situacion: 'pagada', ...datosDelPago(edicion, retenidos) };
}

/** El cuerpo de «Aclarar», que no cambia ni el día ni lo entregado. */
export function cuerpoDeAclarar(edicion: EdicionDePago, motivo: string) {
  const { movimientoBancarioId, medioDelTercero, observacion, origenDelEfectivo } = datosDelPago(edicion);
  const forma = edicion.forma as FormaDeAclarar;
  return {
    ...{ forma, motivo: textoONulo(motivo), movimientoBancarioId, medioDelTercero, observacion },
    ...(origenDelEfectivo ? { origenDelEfectivo } : {}),
  };
}

function faltaDeLaRetencion(edicion: EdicionDePago, retenidos: readonly ImpuestoRetenido[]): string[] {
  if (!edicion.noRetuve) return [];
  const faltan: string[] = [];
  if (retencionesNoPracticadas(edicion, retenidos).length === 0) faltan.push('marcar qué no le retuvo');
  if (!edicion.tratoDeLaRetencion) faltan.push('decir quién paga lo que no se retuvo');
  return faltan;
}

export interface CondicionesDelPago {
  /** Los impuestos que la factura tiene retenidos. */
  retenidos?: readonly ImpuestoRetenido[];
  /** Con Bancos, «Banco» pide elegir el movimiento. */
  conBancos: boolean;
  /** Para un pago (no una devolución): si hay que decir de dónde salió el efectivo. */
  guardado?: GuardadoDelPago | undefined;
}

/** Lo que falta contestar de los datos de un pago, en palabras del usuario. */
export function pendientesDeLosDatos(edicion: EdicionDePago, condiciones: CondicionesDelPago): string[] {
  if (!edicion.forma) return ['decir con qué se pagó'];
  const faltan = faltaDeLaRetencion(edicion, condiciones.retenidos ?? []);
  if (edicion.forma === 'banco' && condiciones.conBancos && !edicion.movimientoBancarioId) {
    faltan.push('elegir el cheque o la transferencia');
  }
  if (preguntaDeDondeSalio(condiciones.guardado, edicion.forma) && !edicion.origenDelEfectivo) {
    faltan.push('decir de dónde salió el efectivo');
  }
  return faltan;
}

/** Lo que falta contestar de «¿Ya se pagó?». */
export function pendientesDelPago(edicion: EdicionDePago, condiciones: CondicionesDelPago): string[] {
  if (!edicion.situacion) return ['contestar si ya se pagó'];
  return edicion.situacion === 'pendiente' ? [] : pendientesDeLosDatos(edicion, condiciones);
}

/** El formulario a partir de lo que ya trae el borrador de un DTE o una solicitud. */
export function edicionDesdeRespuesta(respuesta: RespuestaDePago | null | undefined): EdicionDePago {
  if (!respuesta) return edicionDePagoVacia();
  if (respuesta.situacion === 'pendiente') return edicionDePagoVacia({ situacion: 'pendiente' });
  const { situacion, forma, fecha, sinRetener, observacion, ...resto } = respuesta;
  return edicionDePagoVacia({
    ...resto,
    ...{ situacion, forma, sinRetener, noRetuve: sinRetener.length > 0 },
    fecha: fecha ?? '',
    observacion: observacion ?? '',
  });
}

/** «¿Qué pasó con ese dinero?» */
export interface EdicionDelDinero {
  respuesta: 'devuelto' | 'pendiente' | 'nunca_se_pago' | null;
  devolucion: EdicionDePago;
}

export const edicionDelDineroVacia = (): EdicionDelDinero => ({ respuesta: null, devolucion: edicionDePagoVacia() });

export function respuestaDelDinero({ respuesta, devolucion }: EdicionDelDinero): RespuestaDelDinero | null {
  if (!respuesta) return null;
  if (respuesta !== 'devuelto') return { respuesta };
  return devolucion.forma ? { respuesta, devolucion: datosDelPago(devolucion) } : null;
}

export function pendientesDelDinero(edicion: EdicionDelDinero, conBancos: boolean): string[] {
  if (!edicion.respuesta) return ['decir qué pasó con ese dinero'];
  return edicion.respuesta === 'devuelto' ? pendientesDeLosDatos(edicion.devolucion, { conBancos }) : [];
}
