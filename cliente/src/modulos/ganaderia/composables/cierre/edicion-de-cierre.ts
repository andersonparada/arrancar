import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { moverFecha } from '../salidas/filtros-de-lineas-del-libro';
import { cierreSugerido } from './cierre-sugerido';

export type ModoDeCierre = 'cerrar' | 'reabrir';

/** La ventana de cerrar o reabrir Ganadería. */
export interface EdicionDeCierre {
  modo: ModoDeCierre;
  /** La fecha que quedará vigente (`AAAA-MM-DD`). */
  fecha: string;
  /** Solo al reabrir. */
  motivo: string;
}

export const LETRAS_DEL_MOTIVO = { minimo: 10, maximo: 300 } as const;

/** Al cerrar se propone el último corte sin cerrar; al reabrir la fecha la escoge quien reabre. */
export function edicionInicial(
  modo: ModoDeCierre,
  hoy: string,
  vigente: { cerradoHasta: string | null; fechaDeInicio?: string | null },
): EdicionDeCierre {
  const sugerida = modo === 'cerrar' ? cierreSugerido(hoy, vigente.cerradoHasta, vigente.fechaDeInicio) : null;
  const fecha = sugerida ?? '';
  return { modo, fecha, motivo: '' };
}

/** La última fecha que deja elegir el calendario: hoy al cerrar; al reabrir, el día antes del cierre vigente. */
export function fechaMaxima(modo: ModoDeCierre, hoy: string, cerradoHasta: string | null): string {
  return modo === 'reabrir' && cerradoHasta ? moverFecha(cerradoHasta, -1) : hoy;
}

function errorDelMotivo({ modo, motivo }: EdicionDeCierre): string | null {
  if (modo === 'cerrar') return null;
  const letras = motivo.trim().length;
  const { minimo, maximo } = LETRAS_DEL_MOTIVO;
  return letras < minimo || letras > maximo ? `Escriba por qué se reabre, con ${minimo} a ${maximo} letras.` : null;
}

/** Lo que falta para poder enviar; las reglas sobre la fecha las decide el servidor. */
export function erroresDeCierre(edicion: EdicionDeCierre): Record<string, string> {
  const errores: Record<string, string> = {};
  if (!edicion.fecha) errores.fecha = 'Escoja la fecha.';
  const motivo = errorDelMotivo(edicion);
  if (motivo) errores.motivo = motivo;
  return errores;
}

/** Qué va a pasar, para leerlo antes de confirmar. */
export function efectoDelCambio({ modo, fecha }: Pick<EdicionDeCierre, 'modo' | 'fecha'>): string {
  if (!fecha) return 'Escoja la fecha para ver qué va a pasar.';
  const texto = formatearFecha(fecha);
  if (modo === 'reabrir')
    return `La fecha de cierre volverá al ${texto}: lo que tenga fecha posterior se podrá registrar y corregir otra vez, aunque ya se haya informado. Cuando termine, vuelva a cerrar.`;
  return `Con fecha hasta el ${texto} ya no se podrán registrar ni anular altas, bajas, compras, ventas, partos, leche ni conteos, ni cambiar categoría o propiedad, ni trasladar entre fincas. Reabrir pide un permiso especial y un motivo.`;
}
