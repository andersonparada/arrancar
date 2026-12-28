import type { DatosDeDesteteDeCamada, SinDestetados } from '../../servicios/camadas.api';
import type { LoteEnLista } from '../../servicios/lotes.api';
import { pesoEscritoEnKilos, type UnidadDePeso } from '../animales/conversion-de-peso';
import { hoyEnIso } from '../animales/edicion-de-animal';
import { destinosDePaso } from '../cabezas/lotes-por-cabezas';
import type { HembraElegida } from './edicion-de-servicio';
import type { FincaYDueno } from './lotes-de-camada';
import { TEXTOS_DE_ORIGEN_QUE_FALTA, type OrigenFalta } from './origen-del-destete';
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
  /** La finca y el dueño de la cerda: limitan de qué lotes pueden salir. Nulo mientras no se conozcan. */
  cerda: FincaYDueno | null;
  /** Por qué no se ofrece el lote donde nacieron (entonces hay que decir de cuál salen); nulo si sí se ofrece. */
  origenFalta: OrigenFalta | null;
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
  cerda: null,
  origenFalta: null,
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

/** Con lechones y sin el lote de la camada, sin haber elegido otro. */
const faltaElOrigen = ({ origenFalta, loteDeOrigenId }: EdicionDeDesteteDeCamada, cabezas: number | null): boolean =>
  cabezas !== 0 && origenFalta !== null && !loteDeOrigenId;

/** Al cerrar con «Murieron todos», si el lote aún tiene lechones hay que anotar sus muertes; vacío si no aplica. */
export function avisoDeLechonesSinMuerte(edicion: EdicionDeDesteteDeCamada): string {
  const { cabezas, sinDestetados, enElLote, lotes, loteDeOrigenId } = edicion;
  if (!pideMotivo(cabezas) || sinDestetados !== 'murieron' || !enElLote) return '';
  const nombre = lotes.find((lote) => lote.id === loteDeOrigenId)?.nombre;
  const lechones = enElLote === 1 ? '1 lechón' : `${enElLote} lechones`;
  const lote = nombre ? `El lote «${nombre}»` : 'El lote';
  return `${lote} aún tiene ${lechones}: anote las muertes si son de esta camada. El destete no los saca del lote.`;
}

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
    errores.loteDeOrigenId = `Elija de qué lote salen. ${TEXTOS_DE_ORIGEN_QUE_FALTA[edicion.origenFalta!]}`;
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
