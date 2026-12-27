import { textoONulo } from '@/modulos/core/utilidades/edicion';
import type { CausaDeBaja, DatosDeBaja, TipoDeBaja } from '../../servicios/bajas.api';
import { cabezasEscritas, textoDeCabezas } from '../cabezas/lotes-por-cabezas';
import { hoyEnIso } from '../animales/edicion-de-animal';
import { numeroPositivoONulo } from './edicion-de-numeros';
import { NOMBRES_DE_TIPO_DE_BAJA } from './textos-de-salidas';
import { erroresDeForzado, forzadoDe, type ForzadoEscrito } from './forzado-de-retiro';

export type TipoDeBajaSinVenta = Exclude<TipoDeBaja, 'venta'>;

/** Lo que se escribe para dar de baja un animal que no se vende. */
export interface EdicionDeBaja extends ForzadoEscrito {
  animalId: string | null;
  /** Cómo se llama el animal elegido, para ofrecerlo aunque no salga en la búsqueda. */
  animalTexto: string;
  fecha: string;
  tipo: TipoDeBajaSinVenta | null;
  causa: CausaDeBaja | null;
  detalleDeCausa: string;
  /** En la unidad de peso de la empresa; vacío si no se pesó. */
  peso: string;
  observaciones: string;
  /** Salen cabezas de un lote, no un animal con arete. */
  porCabezas: boolean;
  loteId: string | null;
  categoria: string | null;
  cabezas: string;
}

export const bajaNueva = (animalId: string | null = null, hoy: string = hoyEnIso()): EdicionDeBaja => ({
  animalId,
  animalTexto: '',
  fecha: hoy,
  tipo: null,
  causa: null,
  detalleDeCausa: '',
  peso: '',
  observaciones: '',
  motivoDeForzado: '',
  pideForzar: false,
  porCabezas: false,
  loteId: null,
  categoria: null,
  cabezas: '',
});

/** Lo que falta de lo que sale: las cabezas de un lote o el animal. */
function erroresDeLoQueSale(edicion: EdicionDeBaja): Record<string, string> {
  if (!edicion.porCabezas) return edicion.animalId ? {} : { animalId: 'Elija el animal que sale del hato.' };
  const errores: Record<string, string> = {};
  if (!edicion.loteId) errores.loteId = 'Elija el lote.';
  if (!edicion.categoria) errores.categoria = 'Elija qué son.';
  if (!cabezasEscritas(edicion.cabezas)) errores.cabezas = 'Escriba cuántas salen (1 o más, sin decimales).';
  return errores;
}

/** La muerte pide la causa. */
export const pideCausa = (tipo: TipoDeBajaSinVenta | null): boolean => tipo === 'muerte';

/** El detalle es obligatorio en el robo, el extravío, la donación (a quién) y cuando la causa es «otra». */
export function pideDetalle(edicion: Pick<EdicionDeBaja, 'tipo' | 'causa'>): boolean {
  const tipos: (TipoDeBajaSinVenta | null)[] = ['robo', 'extravio', 'donacion'];
  return tipos.includes(edicion.tipo) || (edicion.tipo === 'muerte' && edicion.causa === 'otra');
}

/** La carne de un animal que se consume o se dona puede estar en retiro: solo ahí el servidor puede pedir forzar. */
export const puedeEstarEnRetiro = (tipo: TipoDeBajaSinVenta | null): boolean =>
  tipo === 'consumo_interno' || tipo === 'donacion';

/** Lo que dice el detalle según el tipo: a quién se dona o qué pasó. */
export const etiquetaDelDetalle = (tipo: TipoDeBajaSinVenta | null): string =>
  tipo === 'donacion' ? 'A quién se dona' : 'Qué pasó';

/** Lo que falta de la causa y del detalle, según el tipo de baja. */
function erroresDeCausa(edicion: EdicionDeBaja): Record<string, string> {
  const errores: Record<string, string> = {};
  if (pideCausa(edicion.tipo) && !edicion.causa) errores.causa = 'Elija la causa de la muerte.';
  if (pideDetalle(edicion) && !edicion.detalleDeCausa.trim())
    errores.detalleDeCausa = `Escriba ${etiquetaDelDetalle(edicion.tipo).toLowerCase()}.`;
  return errores;
}

/** Los errores por campo que se pueden detectar sin preguntar al servidor. */
export function erroresDeBaja(edicion: EdicionDeBaja): Record<string, string> {
  const errores: Record<string, string> = {
    ...erroresDeCausa(edicion),
    ...erroresDeForzado(edicion),
    ...erroresDeLoQueSale(edicion),
  };
  if (!edicion.fecha) errores.fecha = 'Escriba la fecha de la baja.';
  if (!edicion.tipo) errores.tipo = 'Elija cómo salió el animal.';
  if (edicion.peso.trim() && numeroPositivoONulo(edicion.peso, 2) === null)
    errores.peso = 'Escriba el peso como un número mayor que cero, con hasta 2 decimales.';
  return errores;
}

/** El animal o las cabezas que salen. */
const loQueSale = (edicion: EdicionDeBaja) =>
  edicion.porCabezas
    ? {
        loteId: edicion.loteId ?? '',
        categoria: edicion.categoria ?? '',
        cabezas: cabezasEscritas(edicion.cabezas) ?? 0,
        // La pone quien guarda: es la misma mientras la captura no cambie.
        claveDeCaptura: '',
      }
    : { animalId: edicion.animalId ?? '' };

/** Lo que se manda al servidor; `null` si aún falta algo. La causa solo viaja en una muerte. */
export function datosDeBaja(edicion: EdicionDeBaja, enKilos: (texto: string) => number | null): DatosDeBaja | null {
  if (Object.keys(erroresDeBaja(edicion)).length || !edicion.tipo) return null;
  const peso = edicion.peso.trim() ? enKilos(edicion.peso) : null;
  return {
    ...loQueSale(edicion),
    fecha: edicion.fecha,
    tipo: edicion.tipo,
    causa: pideCausa(edicion.tipo) ? edicion.causa : null,
    detalleDeCausa: textoONulo(edicion.detalleDeCausa),
    pesoKg: peso === null ? null : peso.toFixed(2),
    observaciones: textoONulo(edicion.observaciones),
    forzarRetiro: forzadoDe(edicion),
  };
}

/** La frase que explica qué va a pasar al guardar, para verla antes de confirmar. */
export function resumenDeBaja(edicion: EdicionDeBaja, lote = 'el lote'): string {
  const aQuien = edicion.animalTexto ? `a ${edicion.animalTexto}` : 'al animal';
  const como = edicion.tipo ? NOMBRES_DE_TIPO_DE_BAJA[edicion.tipo].toLowerCase() : 'baja';
  if (edicion.porCabezas)
    return (
      `Se darán de baja ${textoDeCabezas(cabezasEscritas(edicion.cabezas) ?? 0)} de ${lote} por ${como}. ` +
      'Si fue un error, la baja se puede anular.'
    );
  return (
    `Se dará de baja ${aQuien} por ${como}: sale del hato y se cierran su ubicación, su lote y su lactancia. ` +
    'Si fue un error, la baja se puede anular.'
  );
}
