import { opcionesDeRegistros, type OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { DatosDeJornada } from '../../servicios/jornadas.api';
import type { Lote } from '../../servicios/lotes.api';
import { hoyEnIso } from '../animales/edicion-de-animal';
import type { ActividadDeManga } from '../reproduccion/actividades-de-manga';

/** Lo que se elige para abrir una manga. */
export interface EdicionDeManga {
  actividad: ActividadDeManga;
  localidadId: string | null;
  /** Opcional: con lote, la manga conoce a los animales y dice cuáles faltan por pesar. */
  loteId: string | null;
  fecha: string;
  responsable: string;
}

export const edicionDeMangaNueva = (
  responsable: string,
  hoy: string = hoyEnIso(),
  actividad: ActividadDeManga = 'pesaje',
): EdicionDeManga => ({
  actividad,
  localidadId: null,
  loteId: null,
  fecha: hoy,
  responsable,
});

/** Los lotes abiertos de la finca elegida (todos si aún no se eligió finca). */
export const lotesDeLaFinca = <T extends Pick<Lote, 'localidadId' | 'estado'>>(
  lotes: T[],
  localidadId: string | null,
): T[] => lotes.filter((lote) => lote.estado === 'abierto' && (!localidadId || lote.localidadId === localidadId));

/** Las opciones del selector de lotes: «Sin lote» primero y luego por nombre. */
export function opcionesDeLotesDeManga(lotes: Pick<Lote, 'id' | 'nombre' | 'cabezas'>[]): OpcionDeRegistro[] {
  const ordenados = [...lotes].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  const base = opcionesDeRegistros(ordenados, (lote) => `${lote.nombre} (${lote.cabezas})`, false);
  return base.map((opcion) => (opcion.valor === null ? { ...opcion, texto: 'Sin lote (buscar por arete)' } : opcion));
}

/** Lo que falta para abrir la manga, dicho como instrucción; vacío si ya se puede. */
export function queFaltaParaAbrirManga(edicion: EdicionDeManga): string {
  if (!edicion.localidadId) return 'Elija la finca donde se hace la manga.';
  if (!edicion.fecha) return 'Escriba la fecha de la manga.';
  if (!edicion.responsable.trim()) return 'Escriba quién hace la manga.';
  return '';
}

/**
 * El permiso que falta para encontrar los animales en la manga; vacío si se puede. Sin «Ver animales» solo se pesa por
 * lote, y para elegir un lote hace falta «Ver lotes».
 */
export function queFaltaParaBuscarAnimales(
  permisos: { animales: boolean; lotes: boolean },
  loteId: string | null,
): string {
  if (permisos.animales) return '';
  if (!permisos.lotes) {
    return 'Su rol no puede buscar animales ni elegir un lote: pida los permisos «Ver animales» o «Ver lotes» antes de abrir la manga.';
  }
  if (!loteId) return 'Elija un lote: su rol no puede buscar animales sueltos (falta el permiso «Ver animales»).';
  return '';
}

/** La jornada que se abre, de la actividad elegida; `null` si aún falta algo. */
export function datosDeJornada(edicion: EdicionDeManga): DatosDeJornada | null {
  if (queFaltaParaAbrirManga(edicion) || !edicion.localidadId) return null;
  return {
    fecha: edicion.fecha,
    localidadId: edicion.localidadId,
    loteId: edicion.loteId,
    actividad: edicion.actividad,
    responsable: edicion.responsable.trim(),
    observaciones: null,
  };
}
