import { ErrorApi } from '@/modulos/core/servicios/cliente-http';

/** Pagar a la gente «Del dinero guardado de las ventas» (CXC-DG-C): solo con Ventas y cobros y su permiso. */
export const NOMBRE_DE_LO_GUARDADO = 'Del dinero guardado de las ventas';

/** Lo que se le explica a quien la elige, antes de pagar. */
export const AYUDA_DE_LO_GUARDADO =
  'El dinero sale de lo guardado de las ventas en este mismo paso; no lo anote aparte. Si no alcanza, no se registra nada.';

interface Sesion {
  moduloActivo(clave: string): boolean;
  puede(permiso: string): boolean;
}

/** Quien paga de lo guardado necesita además el permiso de registrar lo que sale de él. */
export const puedePagarConLoGuardado = (sesion: Sesion): boolean =>
  sesion.moduloActivo('cuentas-por-cobrar') && sesion.puede('cuentas-por-cobrar.salidas-de-valores.crear');

const EN_OTRA_FECHA = 'Deje vacía la «Fecha de entrega» y escriba en el motivo qué día se entregó.';

/** Cómo corregir cada rechazo del dinero guardado; ninguno dice cuánto hay. */
const COMO_CORREGIR: Record<string, string> = {
  efectivo_guardado_insuficiente:
    'No hay tanto dinero guardado de las ventas en esa fecha. No se registró nada. Si falta anotar una venta o un ' +
    'cobro en efectivo, anótelo y vuelva a intentar; si no, pague menos o de otra forma.',
  dinero_ya_contado: `El dinero guardado ya se contó después de esa fecha. No se registró nada. ${EN_OTRA_FECHA}`,
  mes_de_salida_cerrado: `Ese mes ya se cerró. No se registró nada. ${EN_OTRA_FECHA}`,
};

/** El mismo error con un mensaje que dice cómo corregir desde Planilla; los demás quedan como vinieron. */
export function errorDeLoGuardado(error: unknown): unknown {
  if (!(error instanceof ErrorApi)) return error;
  const mensaje = COMO_CORREGIR[error.codigo];
  return mensaje ? new ErrorApi(error.estado, { codigo: error.codigo, mensaje, detalles: error.detalles }) : error;
}

/** Hace la llamada y, si el servidor la rechaza por el dinero guardado, explica qué hacer. */
export async function conAyudaDeLoGuardado<T>(llamada: () => Promise<T>): Promise<T> {
  try {
    return await llamada();
  } catch (error) {
    throw errorDeLoGuardado(error);
  }
}
