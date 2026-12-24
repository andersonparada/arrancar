import { errorDeCifra } from '@/modulos/core/utilidades/cifra-escrita';
import { sinMiles } from '@/modulos/core/utilidades/numero-escrito';
import { textoDeEdicion, textoONulo } from '@/modulos/core/utilidades/edicion';
import type { DatosDeEdicionDeLote, DatosDeLote, FinalidadDeLote, FichaDeLote } from '../../servicios/lotes.api';
import { hoyEnIso } from '../animales/edicion-de-animal';
import type { Especie } from '../especies';
import { LIBRAS_POR_KILO, type UnidadDePeso } from '../animales/conversion-de-peso';

export const NOMBRES_DE_FINALIDAD: Record<FinalidadDeLote, string> = {
  levante: 'Levante',
  engorde: 'Engorde',
  cria: 'Cría',
  ordeno: 'Ordeño',
  reemplazo: 'Reemplazo',
  descarte: 'Descarte',
  otro: 'Otro',
};

/** Lo que muestra cada campo del formulario mientras se registra o se corrige un lote. */
export interface EdicionDeLote {
  id: string | null;
  codigo: string;
  nombre: string;
  localidadId: string | null;
  especie: Especie;
  finalidad: FinalidadDeLote;
  fechaDeInicio: string;
  /** En la unidad de peso de la empresa. */
  pesoMeta: string | number;
  /** En la unidad de peso de la empresa por día. */
  gdpMeta: string | number;
  fechaObjetivo: string;
  observaciones: string;
}

/** Un lote nuevo: de la especie dada, de levante y empezando hoy. */
export const edicionDeLoteNuevo = (especie: Especie = 'bovino', hoy: string = hoyEnIso()): EdicionDeLote => ({
  id: null,
  codigo: '',
  nombre: '',
  localidadId: null,
  especie,
  finalidad: 'levante',
  fechaDeInicio: hoy,
  pesoMeta: '',
  gdpMeta: '',
  fechaObjetivo: '',
  observaciones: '',
});

/** Un peso guardado en kilos, escrito en la unidad de la empresa (vacío si no hay). */
const metaParaEditar = (kilos: string | null, unidad: UnidadDePeso, decimales: number): string => {
  if (kilos === null || kilos === '') return '';
  const valor = unidad === 'lb' ? Number(kilos) * LIBRAS_POR_KILO : Number(kilos);
  return String(Number(valor.toFixed(decimales)));
};

/**
 * Lo escrito en la unidad de la empresa, en kilos con los decimales dados; `null` si está vacío. Lo que no sirve tal como
 * está (negativo, decimales de más) viaja igual: el servidor lo rechaza en vez de guardar otra cifra.
 */
const metaEnKilos = (texto: string | number, unidad: UnidadDePeso, decimales: number): string | null => {
  const escrito = textoONulo(texto);
  if (escrito === null) return null;
  const valor = Number(sinMiles(String(escrito)));
  if (errorDeCifra(escrito, decimales)) return String(escrito);
  return (unidad === 'lb' ? valor / LIBRAS_POR_KILO : valor).toFixed(decimales);
};

/** El formulario con los datos del lote guardado; las metas se muestran en la unidad de peso de la empresa. */
export const edicionDeLote = (lote: FichaDeLote, unidad: UnidadDePeso = 'kg'): EdicionDeLote => ({
  id: lote.id,
  codigo: textoDeEdicion(lote.codigo),
  nombre: textoDeEdicion(lote.nombre),
  localidadId: lote.localidadId,
  especie: lote.especie,
  finalidad: lote.finalidad,
  fechaDeInicio: textoDeEdicion(lote.fechaDeInicio),
  pesoMeta: metaParaEditar(lote.pesoMetaKg, unidad, 2),
  gdpMeta: metaParaEditar(lote.gdpMetaKg, unidad, 3),
  fechaObjetivo: textoDeEdicion(lote.fechaObjetivo),
  observaciones: textoDeEdicion(lote.observaciones),
});

/**
 * Lo que se corrige de un lote ya guardado: la finca y la especie no viajan (el servidor no las acepta). Las metas
 * viajan en kilos.
 */
export const datosDeEdicionDeLote = (edicion: EdicionDeLote, unidad: UnidadDePeso = 'kg'): DatosDeEdicionDeLote => ({
  codigo: edicion.codigo.trim(),
  nombre: edicion.nombre.trim(),
  finalidad: edicion.finalidad,
  fechaDeInicio: edicion.fechaDeInicio,
  pesoMetaKg: metaEnKilos(edicion.pesoMeta, unidad, 2),
  gdpMetaKg: metaEnKilos(edicion.gdpMeta, unidad, 3),
  fechaObjetivo: textoONulo(edicion.fechaObjetivo),
  observaciones: textoONulo(edicion.observaciones),
});

/** Lo que se manda para registrar un lote: lo corregible y, además, su finca y su especie. */
export const datosDeLote = (edicion: EdicionDeLote, unidad: UnidadDePeso = 'kg'): DatosDeLote => ({
  ...datosDeEdicionDeLote(edicion, unidad),
  localidadId: edicion.localidadId ?? '',
  especie: edicion.especie,
});
