import { textoONulo } from '@/modulos/core/utilidades/edicion';
import type { DatosDePesajeDeLote, PesajeDeLote } from '../../servicios/pesajes-de-lote.api';
import { pesoEscritoEnKilos, pesoParaMostrar, type UnidadDePeso } from '../animales/conversion-de-peso';
import { hoyEnIso } from '../animales/edicion-de-animal';

/** Lo que se escribe al pesar un lote: cuántas cabezas se pesaron y lo que pesaron juntas. */
export interface EdicionDePesajeDeLote {
  abierta: boolean;
  /** El pesaje que se corrige; `null` al registrar uno nuevo. */
  id: string | null;
  fecha: string;
  cabezasPesadas: string;
  /** El peso de todas las cabezas pesadas juntas, en la unidad de la empresa. */
  pesoTotal: string;
  observaciones: string;
}

export const pesajeDeLoteCerrado = (): EdicionDePesajeDeLote => ({
  abierta: false,
  id: null,
  fecha: hoyEnIso(),
  cabezasPesadas: '',
  pesoTotal: '',
  observaciones: '',
});

/** Cuántas cabezas pesadas se proponen: por cabezas lo usual es pesar una muestra, así que ninguna. */
export const cabezasPropuestas = (cabezasDelLote: number, porCabezas: boolean): number =>
  porCabezas ? 0 : cabezasDelLote;

/** Un pesaje de lote nuevo: propone las cabezas que se le digan (con 0, la casilla queda vacía). */
export const pesajeDeLoteNuevo = (cabezasDelLote: number, hoy: string = hoyEnIso()): EdicionDePesajeDeLote => ({
  ...pesajeDeLoteCerrado(),
  abierta: true,
  fecha: hoy,
  cabezasPesadas: cabezasDelLote > 0 ? String(cabezasDelLote) : '',
});

export const pesajeDeLoteParaCorregir = (pesaje: PesajeDeLote, unidad: UnidadDePeso): EdicionDePesajeDeLote => ({
  abierta: true,
  id: pesaje.id,
  fecha: pesaje.fecha,
  cabezasPesadas: String(pesaje.cabezasPesadas),
  pesoTotal: String(pesoParaMostrar(Number(pesaje.pesoTotalKg), unidad)),
  observaciones: pesaje.observaciones ?? '',
});

const cabezasEscritas = (texto: string): number | null => {
  const valor = Number(texto.trim());
  return Number.isInteger(valor) && valor > 0 ? valor : null;
};

/** Lo que se manda al servidor; `null` si faltan las cabezas o el peso, o no son números mayores que cero. */
export function datosDePesajeDeLote(edicion: EdicionDePesajeDeLote, unidad: UnidadDePeso): DatosDePesajeDeLote | null {
  const cabezas = cabezasEscritas(edicion.cabezasPesadas);
  const kilos = pesoEscritoEnKilos(edicion.pesoTotal, unidad);
  if (cabezas === null || kilos === null) return null;
  return {
    fecha: edicion.fecha,
    cabezasPesadas: cabezas,
    pesoTotalKg: kilos.toFixed(2),
    observaciones: textoONulo(edicion.observaciones),
  };
}

/** El peso promedio por cabeza que saldría de lo escrito, en la unidad de la empresa; `null` si aún no se puede. */
export function promedioEscrito(edicion: EdicionDePesajeDeLote, unidad: UnidadDePeso): number | null {
  const cabezas = cabezasEscritas(edicion.cabezasPesadas);
  const kilos = pesoEscritoEnKilos(edicion.pesoTotal, unidad);
  if (cabezas === null || kilos === null) return null;
  return pesoParaMostrar(kilos / cabezas, unidad);
}

/** Lo que falta para guardar, dicho como instrucción; vacío si ya se puede. */
export function queFaltaDelPesajeDeLote(edicion: EdicionDePesajeDeLote, unidad: UnidadDePeso): string {
  if (cabezasEscritas(edicion.cabezasPesadas) === null) return 'Escriba cuántas cabezas se pesaron.';
  if (pesoEscritoEnKilos(edicion.pesoTotal, unidad) === null)
    return 'Escriba el peso total de esas cabezas, con hasta 2 decimales.';
  return '';
}
