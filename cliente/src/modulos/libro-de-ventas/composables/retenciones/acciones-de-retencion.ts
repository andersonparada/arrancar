import { aCentavos } from '../comunes/dinero';
import type { RetencionRecibida } from '../../servicios/retenciones.api';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { esperaConstancia, periodoEnLetras, SIN_CONSTANCIA_NO_SE_RESTA } from './datos-de-retenciones';
import { primerDia } from './mes-de-la-retencion';

export const MAXIMO_DEL_MOTIVO_DE_RETENCION = 300;

export type AccionDeRetencion = 'ajustar' | 'periodo' | 'anular';

/** Lo que se escribe en la ventana de una acción sobre una retención. */
export interface EdicionDeAccion {
  retencion: RetencionRecibida | null;
  accion: AccionDeRetencion;
  motivo: string;
  /** El monto nuevo (ajustar). */
  monto: string;
  /** `AAAA-MM` (cambiar el período). */
  periodo: string;
}

export const edicionDeAccionVacia = (): EdicionDeAccion => ({
  retencion: null,
  accion: 'anular',
  motivo: '',
  monto: '',
  periodo: '',
});

/** Abre la ventana: el monto y el período empiezan en lo que la retención ya tiene. */
export const edicionDeAccionAbierta = (retencion: RetencionRecibida, accion: AccionDeRetencion): EdicionDeAccion => ({
  retencion,
  accion,
  motivo: '',
  monto: retencion.monto,
  periodo: retencion.periodoDeAplicacion.slice(0, 7),
});

/** El monto nuevo: entre cero y la base, y distinto del que ya tiene. */
function errorDelMonto(edicion: EdicionDeAccion, retencion: RetencionRecibida): string | null {
  const monto = aCentavos(edicion.monto);
  const base = aCentavos(retencion.base);
  if (monto === null || monto < 0) return 'Escriba el monto que retuvo el cliente, por ejemplo 150.00.';
  if (base !== null && monto > base) return `El monto no puede pasar de la base (${formatearMonto(retencion.base)}).`;
  return monto === aCentavos(retencion.monto) ? 'El monto es el mismo que ya tiene: escriba el nuevo.' : null;
}

function errorDelMotivo(texto: string): string | null {
  const motivo = texto.trim();
  if (!motivo) return 'Diga el motivo, en pocas palabras.';
  const tope = MAXIMO_DEL_MOTIVO_DE_RETENCION;
  return motivo.length > tope ? `El motivo no puede pasar de ${tope} letras.` : null;
}

/** Revisa lo que se puede saber sin el servidor. */
export function erroresDeAccion(edicion: EdicionDeAccion): Record<string, string> {
  const { retencion } = edicion;
  const errores: Record<string, string | null> = { motivo: errorDelMotivo(edicion.motivo) };
  if (retencion && edicion.accion === 'ajustar') errores.monto = errorDelMonto(edicion, retencion);
  if (retencion && edicion.accion === 'periodo' && edicion.periodo === retencion.periodoDeAplicacion.slice(0, 7)) {
    errores.periodo = 'Escoja un mes distinto del actual.';
  }
  return Object.fromEntries(Object.entries(errores).filter((par): par is [string, string] => par[1] !== null));
}

/** Los meses que se ofrecen: ninguno anterior al de la factura. */
export function sinMesesAnterioresALaFactura<T extends { valor: string }>(
  opciones: readonly T[],
  fechaDelDocumento: string | null,
): T[] {
  const minimo = fechaDelDocumento ? primerDia(fechaDelDocumento).slice(0, 7) : '';
  return opciones.filter((opcion) => opcion.valor !== '' && opcion.valor >= minimo);
}

const dondeCuentaHoy = (retencion: RetencionRecibida): string =>
  esperaConstancia(retencion)
    ? `${SIN_CONSTANCIA_NO_SE_RESTA}.`
    : `Hoy cuenta en ${periodoEnLetras(retencion.periodoDeAplicacion)}.`;

/** Qué va a pasar, antes de confirmar. */
export function resumenDeAccion(edicion: EdicionDeAccion): string {
  const { retencion } = edicion;
  if (!retencion) return '';
  const base = `${retencion.nombreDeLaRegla}, ${formatearMonto(retencion.monto)}`;
  if (edicion.accion === 'ajustar') return `${base}. Pasará a ${formatearMonto(edicion.monto || '0')}.`;
  if (edicion.accion === 'periodo') return `${base}. ${dondeCuentaHoy(retencion)}`;
  return `${base}. Dejará de contar y no podrá recuperarla: tendría que informarla de nuevo.`;
}
