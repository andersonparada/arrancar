import { errorDeCifra } from '@/modulos/core/utilidades/cifra-escrita';
import { sinMiles } from '@/modulos/core/utilidades/numero-escrito';
import { textoDeEdicion, textoONulo } from '@/modulos/core/utilidades/edicion';
import type { Propiedad } from '../../servicios/animales.api';
import type {
  DatosDeEdicionDeLote,
  DatosDeLote,
  DatosDeManejo,
  FichaDeLote,
  FinalidadDeLote,
  ManejoDeLote,
} from '../../servicios/lotes.api';
import { especieConCabezas } from '../cabezas/lotes-por-cabezas';
import { hoyEnIso } from '../animales/edicion-de-animal';
import { tiene, type Especie } from '../especies';
import { LIBRAS_POR_KILO, type UnidadDePeso } from '../animales/conversion-de-peso';

export const NOMBRES_DE_FINALIDAD: Record<FinalidadDeLote, string> = {
  levante: 'Levante',
  engorde: 'Engorde',
  cria: 'Cría',
  ordeno: 'Ordeño',
  postura: 'Postura',
  reemplazo: 'Reemplazo',
  descarte: 'Descarte',
  otro: 'Otro',
};

/** La postura se ofrecerá cuando se publiquen los huevos (GAN-H6). */
const sePuedeElegir = (finalidad: string, especie: Especie): boolean => {
  if (finalidad === 'ordeno') return tiene(especie, 'ordeno');
  return finalidad !== 'postura';
};

/** Las finalidades que se ofrecen: el ordeño, solo en las especies que se ordeñan, y la que el lote ya tiene. */
export function finalidadesPara(especie: Especie, actual?: FinalidadDeLote): Record<FinalidadDeLote, string> {
  const opciones = Object.entries(NOMBRES_DE_FINALIDAD).filter(
    ([valor]) => valor === actual || sePuedeElegir(valor, especie),
  );
  return Object.fromEntries(opciones) as Record<FinalidadDeLote, string>;
}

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
  /** Solo cuentan en las especies que admiten cabezas; `null` mientras no se elige (no se propone ninguno). */
  manejo: ManejoDeLote | null;
  propiedad: Propiedad;
  propietarioId: string | null;
  propietario: string;
  porcentajePropio: string;
  lineaGenetica: string;
  instalacionId: string | null;
  /** Para ofrecerla aunque esté inactiva y contar bien su capacidad; no se manda. */
  instalacionGuardada: { id: string; nombre: string } | null;
  cabezas: number;
}

const MANEJO_INICIAL = {
  manejo: null as ManejoDeLote | null,
  propiedad: 'propio' as Propiedad,
  propietarioId: null,
  propietario: '',
  porcentajePropio: '',
  lineaGenetica: '',
};

const manejoParaEditar = (lote: FichaDeLote) => ({
  manejo: lote.manejo ?? ('por_animal' as const),
  propiedad: lote.propiedad ?? MANEJO_INICIAL.propiedad,
  propietarioId: lote.propietarioId ?? null,
  propietario: textoDeEdicion(lote.propietario ?? null),
  porcentajePropio: textoDeEdicion(lote.porcentajePropio ?? null),
  lineaGenetica: textoDeEdicion(lote.lineaGenetica ?? null),
});

/** En ovejas, cabras y cerdos el manejo se elige: no se cambia después, así que no se propone ninguno. */
export function problemasDeManejo({ especie, manejo }: EdicionDeLote): Record<string, string> {
  const falta = especieConCabezas(especie) && especie !== 'ave' && !manejo;
  return falta ? { manejo: 'Elija cómo se lleva el lote.' } : {};
}

/** Lo que viaja del manejo: nada en las especies que solo se llevan por animal; las aves, siempre por cabezas. */
function datosDeManejo(edicion: EdicionDeLote): Partial<DatosDeManejo> {
  if (!especieConCabezas(edicion.especie)) return {};
  // Sin elegir no se llega a mandar: lo detiene «problemasDeManejo».
  const manejo = edicion.especie === 'ave' ? 'por_cabezas' : edicion.manejo!;
  const lineaGenetica = textoONulo(edicion.lineaGenetica);
  if (manejo === 'por_animal') return { manejo, lineaGenetica };
  const ajeno = edicion.propiedad !== 'propio';
  return {
    manejo,
    lineaGenetica,
    propiedad: edicion.propiedad,
    propietarioId: ajeno ? edicion.propietarioId : null,
    propietario: ajeno && !edicion.propietarioId ? textoONulo(edicion.propietario) : null,
    porcentajePropio: edicion.propiedad === 'en_sociedad' ? textoONulo(edicion.porcentajePropio) : null,
  };
}

const SIN_INSTALACION = { instalacionId: null, instalacionGuardada: null, cabezas: 0 };

const instalacionParaEditar = ({ instalacionId, instalacionNombre, cabezas }: FichaDeLote) => ({
  instalacionId: instalacionId ?? null,
  instalacionGuardada: instalacionId ? { id: instalacionId, nombre: instalacionNombre ?? '' } : null,
  cabezas,
});

/** Sin instalación antes ni ahora no viaja nada; quitar la que tenía viaja como `null`. */
const datosDeInstalacion = ({ instalacionId, instalacionGuardada }: EdicionDeLote) =>
  instalacionId || instalacionGuardada ? { instalacionId } : {};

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
  ...MANEJO_INICIAL,
  ...SIN_INSTALACION,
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
  ...manejoParaEditar(lote),
  ...instalacionParaEditar(lote),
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
  ...datosDeManejo(edicion),
  ...datosDeInstalacion(edicion),
});

/** Lo que se manda para registrar un lote: lo corregible y, además, su finca y su especie. */
export const datosDeLote = (edicion: EdicionDeLote, unidad: UnidadDePeso = 'kg'): DatosDeLote => ({
  ...datosDeEdicionDeLote(edicion, unidad),
  localidadId: edicion.localidadId ?? '',
  especie: edicion.especie,
});
