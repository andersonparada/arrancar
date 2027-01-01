import { textoONulo } from '@/modulos/core/utilidades/edicion';
import type { Ajuste, CausaDeAjuste, LineaDeAjuste } from '../../servicios/ajustes.api';
import { CAUSAS_DE_FALTANTE } from './edicion-de-ajuste';
import { admiteCompletarSoporte } from './soporte-posterior';
import { ETIQUETAS_DE_CAUSA_DE_AJUSTE } from './textos-de-ajuste';

/**
 * Lo que se cambia de un faltante antes de aprobar: en un ajuste escrito a mano, el número y la fecha del soporte; en
 * uno de inventario físico, además la causa y el archivo (lo hace quien aprueba).
 */
export interface EdicionEnEspera {
  linea: LineaDeAjuste | null;
  modo: 'numero' | 'conteo';
  causa: CausaDeAjuste | null;
  numero: string;
  fecha: string;
  archivo: File | null;
}

export const esperaVacia = (): EdicionEnEspera => ({
  linea: null,
  modo: 'numero',
  causa: null,
  numero: '',
  fecha: '',
  archivo: null,
});

export const esperaDe = (linea: LineaDeAjuste, modo: EdicionEnEspera['modo']): EdicionEnEspera => ({
  linea,
  modo,
  causa: linea.causa,
  numero: linea.soporteNumero ?? '',
  fecha: linea.soporteFecha ?? '',
  archivo: null,
});

/** La merma normal solo se ofrece en la línea que ya lo es: se puede pasar a faltante, nunca al revés. */
export const opcionesDeCausaDeFaltante = (linea?: Pick<LineaDeAjuste, 'causa'> | null) =>
  [...CAUSAS_DE_FALTANTE, ...(linea?.causa === 'merma_normal' ? (['merma_normal'] as const) : [])]
    .map((causa) => ({
      valor: causa as string | null,
      texto: ETIQUETAS_DE_CAUSA_DE_AJUSTE[causa],
    }))
    .sort((a, b) => a.texto.localeCompare(b.texto, 'es'));

export function erroresEnEspera({ causa, fecha, numero, archivo }: EdicionEnEspera): Record<string, string> {
  const errores: Record<string, string> = {};
  if (!causa) errores.causa = 'Elija la causa: de ella depende el tratamiento del IVA.';
  if (fecha && !numero.trim()) errores.soporteNumero = 'Escriba el número del acta: sin él no se guarda la fecha.';
  if (archivo && !numero.trim()) errores.soporteNumero = 'Escriba el número del acta o de la denuncia del archivo.';
  return errores;
}

export const numeroDeLaEdicion = ({ numero, fecha }: { numero: string; fecha: string }) => ({
  soporteNumero: textoONulo(numero),
  soporteFecha: fecha || null,
});

export type AccionDeLinea = 'completar' | 'corregir' | 'dejar' | 'numero' | 'conteo';

export interface BotonDeLinea {
  accion: AccionDeLinea;
  texto: string;
  permiso: string;
}

const APROBAR = 'inventarios.ajustes.aprobar';

/**
 * El número lo anota quien registra, también en un inventario físico; ahí quien aprueba cambia además la causa y el
 * archivo.
 */
function botonesEnEspera(ajuste: Pick<Ajuste, 'origen'>, linea: LineaDeAjuste): BotonDeLinea[] {
  const texto = linea.soporteNumero ? 'Cambiar número' : 'Anotar número';
  const numero: BotonDeLinea = { accion: 'numero', texto, permiso: 'inventarios.ajustes.crear' };
  if (ajuste.origen !== 'conteo') return [numero];
  return [numero, { accion: 'conteo', texto: 'Causa y soporte', permiso: APROBAR }];
}

/** Lo que se puede hacer con el soporte de un faltante según el estado del ajuste; el servidor valida cada acción. */
export function botonesDeSoporte(ajuste: Pick<Ajuste, 'estado' | 'origen'>, linea: LineaDeAjuste): BotonDeLinea[] {
  if (!linea.cantidad.startsWith('-')) return [];
  if (ajuste.estado === 'por_aprobar') return botonesEnEspera(ajuste, linea);
  if (ajuste.estado !== 'aprobado') return [];
  if (admiteCompletarSoporte(ajuste, linea))
    return [{ accion: 'completar', texto: 'Completar soporte', permiso: APROBAR }];
  if (linea.conSoporte !== true) return [];
  return [
    { accion: 'corregir', texto: 'Corregir soporte', permiso: APROBAR },
    { accion: 'dejar', texto: 'Dejar sin soporte', permiso: APROBAR },
  ];
}
