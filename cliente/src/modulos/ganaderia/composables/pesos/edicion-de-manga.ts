import { opcionesDeRegistros, type OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { DatosDeJornada } from '../../servicios/jornadas.api';
import type { Lote } from '../../servicios/lotes.api';
import { hoyEnIso } from '../animales/edicion-de-animal';

/** Lo que se elige para abrir una manga de pesaje. */
export interface EdicionDeManga {
  localidadId: string | null;
  /** Opcional: con lote, la manga conoce a los animales y dice cuáles faltan por pesar. */
  loteId: string | null;
  fecha: string;
  responsable: string;
}

export const edicionDeMangaNueva = (responsable: string, hoy: string = hoyEnIso()): EdicionDeManga => ({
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
  if (!edicion.localidadId) return 'Elija la finca donde se pesa.';
  if (!edicion.fecha) return 'Escriba la fecha de la manga.';
  if (!edicion.responsable.trim()) return 'Escriba quién hace la manga.';
  return '';
}

/** La jornada de pesaje que se abre; `null` si aún falta algo. */
export function datosDeJornadaDePesaje(edicion: EdicionDeManga): DatosDeJornada | null {
  if (queFaltaParaAbrirManga(edicion) || !edicion.localidadId) return null;
  return {
    fecha: edicion.fecha,
    localidadId: edicion.localidadId,
    loteId: edicion.loteId,
    actividad: 'pesaje',
    responsable: edicion.responsable.trim(),
    observaciones: null,
  };
}
