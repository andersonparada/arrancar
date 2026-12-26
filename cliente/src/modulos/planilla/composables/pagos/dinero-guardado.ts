import { ErrorApi } from '@/modulos/core/servicios/cliente-http';

/** Cómo corregir lo que el servidor rechaza al pagar del dinero guardado y quién puede usarlo. */
interface Sesion {
  moduloActivo(clave: string): boolean;
  puede(permiso: string): boolean;
}

/** Quien paga de lo guardado necesita además el permiso de registrar lo que sale de él. */
export const puedePagarConLoGuardado = (sesion: Sesion): boolean =>
  sesion.moduloActivo('cuentas-por-cobrar') && sesion.puede('cuentas-por-cobrar.salidas-de-valores.crear');

/** El anticipo tiene motivo, donde queda escrito el día real; la pantalla de pagar la planilla no. */
const EN_OTRA_FECHA = {
  anticipo: 'Deje vacía la «Fecha de entrega» y escriba en el motivo qué día se entregó.',
  pago: 'Use «Anotarlo hoy» para registrarlo con fecha de hoy y guardar el día en que se entregó.',
};

type Operacion = keyof typeof EN_OTRA_FECHA | 'correccion';

/** Al corregir un pago no sirve «pague menos»: se busca la venta que falta o la fecha en que salió. */
const SIN_EFECTIVO_AL_CORREGIR =
  'No alcanza el dinero guardado de las ventas en esa fecha. No se cambió nada. Si falta anotar una venta o un cobro ' +
  'en efectivo de ese día o de antes, anótelo y vuelva a intentar. Si no, ese día el dinero no salió de lo guardado: ' +
  'escriba la fecha en que de verdad lo sacó, o anule el pago y regístrelo como se pagó.';

/** Cómo corregir cada rechazo del dinero guardado; ninguno dice cuánto hay. */
const comoCorregir = (operacion: keyof typeof EN_OTRA_FECHA): Record<string, string> => ({
  efectivo_guardado_insuficiente:
    'No hay tanto dinero guardado de las ventas en esa fecha. No se registró nada. Si falta anotar una venta o un ' +
    'cobro en efectivo, anótelo y vuelva a intentar; si no, pague menos o de otra forma.',
  dinero_ya_contado: `El dinero guardado ya se contó después de esa fecha. No se registró nada. ${EN_OTRA_FECHA[operacion]}`,
  mes_de_salida_cerrado: `Ese mes ya se cerró. No se registró nada. ${EN_OTRA_FECHA[operacion]}`,
});

const mensajeDe = (codigo: string, operacion: Operacion): string | undefined => {
  if (operacion !== 'correccion') return comoCorregir(operacion)[codigo];
  return codigo === 'efectivo_guardado_insuficiente' ? SIN_EFECTIVO_AL_CORREGIR : undefined;
};

/** El mismo error con un mensaje que dice cómo corregir desde Planilla; los demás quedan como vinieron. */
export function errorDeLoGuardado(error: unknown, operacion: Operacion = 'anticipo'): unknown {
  if (!(error instanceof ErrorApi)) return error;
  // El que explica que el dinero volvió al anular un pago ya viene dicho por el servidor.
  if ((error.detalles as { seAnotaHoy?: boolean } | undefined)?.seAnotaHoy) return error;
  const mensaje = mensajeDe(error.codigo, operacion);
  return mensaje ? new ErrorApi(error.estado, { codigo: error.codigo, mensaje, detalles: error.detalles }) : error;
}

/** Hace la llamada y, si el servidor la rechaza por el dinero guardado, explica qué hacer. */
export async function conAyudaDeLoGuardado<T>(llamada: () => Promise<T>, operacion?: Operacion): Promise<T> {
  try {
    return await llamada();
  } catch (error) {
    throw errorDeLoGuardado(error, operacion);
  }
}
