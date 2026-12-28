import type { DatosDeDesteteDeCamada, SinDestetados } from '../../servicios/camadas.api';
import type { LoteEnLista } from '../../servicios/lotes.api';
import { pesoEscritoEnKilos, type UnidadDePeso } from '../animales/conversion-de-peso';
import { hoyEnIso } from '../animales/edicion-de-animal';
import { destinosDePaso, lotesPorCabezas } from '../cabezas/lotes-por-cabezas';
import type { HembraElegida } from './edicion-de-servicio';
import { loteUnico } from './lotes-de-camada';
import { conErrores, enteroEscrito, errorDeFecha, type ResultadoDeEdicion } from './resultado-de-edicion';

/** La camada que se desteta. */
export interface CamadaElegida {
  partoId: string;
  madre: HembraElegida;
  nacidosVivos: number;
  /** El lote que recibió a los lechones al nacer. */
  loteId: string;
}

export interface EdicionDeDesteteDeCamada {
  abierta: boolean;
  camada: CamadaElegida | null;
  fecha: string;
  cabezas: string;
  /** En la unidad de la empresa. */
  pesoTotalKg: string;
  sinDestetados: SinDestetados | null;
  loteDeOrigenId: string | null;
  loteDeDestinoId: string | null;
  lotes: LoteEnLista[];
  /** El lote que recibió a los lechones ya no está abierto: hay que decir de cuál salen. */
  origenCerrado: boolean;
  /** Los lechones que hoy hay en el lote de origen; `null` si no se sabe. */
  enElLote: number | null;
}

export const desteteDeCamadaCerrado = (): EdicionDeDesteteDeCamada => ({
  abierta: false,
  camada: null,
  fecha: hoyEnIso(),
  cabezas: '',
  pesoTotalKg: '',
  sinDestetados: null,
  loteDeOrigenId: null,
  loteDeDestinoId: null,
  lotes: [],
  origenCerrado: false,
  enElLote: null,
});

/** Lo que se conserva de un destete para la siguiente cerda: el día y a qué lote pasaron. */
export interface DesteteAnterior {
  fecha: string;
  loteDeDestinoId: string | null;
}

export const desteteDeCamadaNuevo = (
  camada: CamadaElegida,
  anterior: DesteteAnterior | null = null,
  hoy: string = hoyEnIso(),
): EdicionDeDesteteDeCamada => ({
  ...desteteDeCamadaCerrado(),
  abierta: true,
  camada,
  fecha: anterior?.fecha ?? hoy,
  loteDeOrigenId: camada.loteId,
  loteDeDestinoId: anterior?.loteDeDestinoId ?? camada.loteId,
});

/** De qué lotes pueden salir: los de cerdos por cabezas abiertos. */
export const origenesDelDestete = ({ lotes }: Pick<EdicionDeDesteteDeCamada, 'lotes'>): LoteEnLista[] =>
  lotesPorCabezas(lotes).filter((lote) => lote.especie === 'porcino');

/**
 * Lo que cambia al llegar los lotes abiertos. Si el de la camada ya no está entre ellos, se propone el único que haya
 * (o ninguno, para que se elija).
 */
export function alTraerLosLotes(edicion: EdicionDeDesteteDeCamada, lotes: LoteEnLista[]) {
  const { camada, loteDeOrigenId, loteDeDestinoId } = edicion;
  const abierto = (id: string | null) => lotes.some((lote) => lote.id === id);
  if (!camada || abierto(camada.loteId)) return { lotes, origenCerrado: false, loteDeOrigenId, loteDeDestinoId };
  const origen = loteUnico(origenesDelDestete({ lotes }));
  const destino = abierto(loteDeDestinoId) ? loteDeDestinoId : origen;
  return { lotes, origenCerrado: true, loteDeOrigenId: origen, loteDeDestinoId: destino };
}

/** A qué lotes pueden pasar: el propio («quedan en el mismo lote») y los de la misma finca y dueño. */
export function destinosDelDestete({ lotes, loteDeOrigenId }: EdicionDeDesteteDeCamada) {
  const origen = lotes.find((lote) => lote.id === loteDeOrigenId);
  if (!origen) return [];
  return destinosDePaso(origen, lotes).map((lote) => ({
    valor: lote.id,
    texto: lote.id === origen.id ? `Quedan en el mismo lote (${lote.nombre})` : lote.nombre,
  }));
}

/** El destino elegido, si todavía vale para ese origen; si no, se quedan donde están. */
export function destinoValido(edicion: EdicionDeDesteteDeCamada): string | null {
  const vale = destinosDelDestete(edicion).some((destino) => destino.valor === edicion.loteDeDestinoId);
  return vale ? edicion.loteDeDestinoId : edicion.loteDeOrigenId;
}

/** Sin ningún lechón que destetar hay que decir qué pasó. */
export const pideMotivo = (cabezas: string): boolean => enteroEscrito(cabezas) === 0;

function pesoDelDestete({ pesoTotalKg, cabezas }: EdicionDeDesteteDeCamada, unidad: UnidadDePeso): number | null {
  if (!pesoTotalKg.trim() || pideMotivo(cabezas)) return null;
  return pesoEscritoEnKilos(pesoTotalKg, unidad) ?? Number.NaN;
}

/** Con lechones y el lote de la camada cerrado, sin haber elegido otro. */
const faltaElOrigen = ({ origenCerrado, loteDeOrigenId }: EdicionDeDesteteDeCamada, cabezas: number | null): boolean =>
  cabezas !== 0 && origenCerrado && !loteDeOrigenId;

function erroresDelDestete(edicion: EdicionDeDesteteDeCamada, unidad: UnidadDePeso, hoy: string) {
  const errores: Record<string, string> = {};
  const fecha = errorDeFecha(edicion.fecha, hoy);
  if (fecha) errores.fecha = fecha;
  const cabezas = enteroEscrito(edicion.cabezas);
  if (cabezas === null) errores.cabezas = 'Escriba cuántos destetó (0 si ninguno).';
  else if (Number.isNaN(cabezas)) errores.cabezas = 'Escriba un número entero, sin puntos ni comas.';
  if (cabezas === 0 && !edicion.sinDestetados)
    errores.sinDestetados = 'Elija si murieron todos o si ya los vendió o los pasó.';
  if (faltaElOrigen(edicion, cabezas))
    errores.loteDeOrigenId = 'Elija de qué lote salen: donde nacieron ya está cerrado.';
  if (Number.isNaN(pesoDelDestete(edicion, unidad)))
    errores.pesoTotalKg = 'Escriba el peso como un número mayor que cero, con hasta 2 decimales, o déjelo vacío.';
  return errores;
}

/** Sin ningún lechón va el motivo; con lechones, de dónde salen y a dónde van. */
const conLechonesOSin = (edicion: EdicionDeDesteteDeCamada, cabezas: number) =>
  cabezas === 0
    ? { sinDestetados: edicion.sinDestetados, loteDeOrigenId: null, loteDeDestinoId: null }
    : { sinDestetados: null, loteDeOrigenId: edicion.loteDeOrigenId, loteDeDestinoId: destinoValido(edicion) };

/** Lo que se manda (sin lechones no viajan lotes), o los errores a mostrar. */
export function datosDeDesteteDeCamada(
  edicion: EdicionDeDesteteDeCamada,
  contexto: { clave: string; unidad: UnidadDePeso; hoy?: string },
): ResultadoDeEdicion<DatosDeDesteteDeCamada> {
  const errores = erroresDelDestete(edicion, contexto.unidad, contexto.hoy ?? hoyEnIso());
  if (Object.keys(errores).length || !edicion.camada) return conErrores(errores);
  const cabezas = enteroEscrito(edicion.cabezas)!;
  return {
    datos: {
      ...conLechonesOSin(edicion, cabezas),
      partoId: edicion.camada.partoId,
      fecha: edicion.fecha,
      cabezas,
      pesoTotalKg: pesoDelDestete(edicion, contexto.unidad)?.toFixed(2) ?? null,
      claveDeCaptura: contexto.clave,
    },
  };
}

function textoDeLechones(edicion: EdicionDeDesteteDeCamada, cabezas: number, cerda: string): string {
  const destino = edicion.lotes.find((lote) => lote.id === destinoValido(edicion))?.nombre ?? 'su lote';
  return cabezas === 1
    ? `Se desteta 1 lechón de ${cerda} y queda en «${destino}».`
    : `Se destetan ${cabezas} lechones de ${cerda} y quedan en «${destino}».`;
}

/** Lo que va a pasar, para leerlo antes de guardar; vacío mientras no se escriba cuántos. */
export function resumenDelDestete(edicion: EdicionDeDesteteDeCamada): string {
  const cabezas = enteroEscrito(edicion.cabezas);
  if (cabezas === null || Number.isNaN(cabezas) || !edicion.camada) return '';
  if (faltaElOrigen(edicion, cabezas)) return '';
  const cerda = edicion.camada.madre.rotulo;
  if (cabezas === 0) return `Se cierra la camada de ${cerda} sin destetados.`;
  return textoDeLechones(edicion, cabezas, cerda);
}
