import { textoONulo } from '@/modulos/core/utilidades/edicion';
import type { DatosDeMargen, RespaldoDeMargen, TipoDeEmisor } from '../../servicios/mermas.api';

export interface EdicionDeArticuloDelMargen {
  clave: number;
  articuloId: string | null;
  /** `null` son todas las bodegas. */
  bodegaId: string | null;
  porcentaje: string;
  conversion: string;
}

export interface EdicionDeMargen {
  abierta: boolean;
  respaldo: RespaldoDeMargen;
  emisor: string;
  tipoDeEmisor: TipoDeEmisor | null;
  profesion: string;
  colegiado: string;
  esIndependiente: boolean;
  fechaDelDictamen: string;
  archivo: File | null;
  valeDesde: string;
  valeHasta: string;
  condiciones: string;
  articulos: EdicionDeArticuloDelMargen[];
}

let siguienteClave = 1;

export const articuloNuevo = (): EdicionDeArticuloDelMargen => ({
  clave: siguienteClave++,
  articuloId: null,
  bodegaId: null,
  porcentaje: '',
  conversion: '',
});

export const margenNuevo = (abierta = false): EdicionDeMargen => ({
  abierta,
  respaldo: 'dictamen',
  emisor: '',
  tipoDeEmisor: null,
  profesion: '',
  colegiado: '',
  esIndependiente: false,
  fechaDelDictamen: '',
  archivo: null,
  valeDesde: '',
  valeHasta: '',
  condiciones: '',
  articulos: [articuloNuevo()],
});

const esPorcentaje = (texto: string): boolean =>
  /^\d{1,3}(\.\d{1,3})?$/.test(texto) && Number(texto) > 0 && Number(texto) <= 100;

function erroresDelDictamen(edicion: EdicionDeMargen): Record<string, string> {
  const errores: Record<string, string> = {};
  if (!edicion.emisor.trim()) errores.emisor = 'Escriba quién emite el dictamen.';
  if (!edicion.tipoDeEmisor) errores.tipoDeEmisor = 'Elija si es un profesional o una institución.';
  if (!edicion.fechaDelDictamen) errores.fechaDelDictamen = 'Escriba la fecha del dictamen.';
  if (!edicion.archivo) errores.archivo = 'Adjunte el dictamen en PDF.';
  if (edicion.tipoDeEmisor === 'profesional_independiente' && !edicion.esIndependiente) {
    errores.esIndependiente = 'El dictamen es de un experto independiente: confírmelo.';
  }
  return errores;
}

/** Lo que falta en el formulario; las reglas las decide el servidor. */
export function erroresDeMargen(edicion: EdicionDeMargen): Record<string, string> {
  const errores = edicion.respaldo === 'dictamen' ? erroresDelDictamen(edicion) : {};
  if (!edicion.valeDesde) errores.valeDesde = 'Escriba desde cuándo vale.';
  edicion.articulos.forEach((articulo, indice) => {
    if (!articulo.articuloId) errores[`articulos.${indice}.articuloId`] = 'Elija el artículo.';
    if (!esPorcentaje(String(articulo.porcentaje).trim())) {
      errores[`articulos.${indice}.porcentaje`] = 'Escriba un porcentaje mayor que 0, hasta 100, con 3 decimales.';
    }
  });
  return errores;
}

type DatosDelDictamenDeMargen = Pick<
  DatosDeMargen,
  'emisor' | 'tipoDeEmisor' | 'profesion' | 'colegiado' | 'esIndependiente' | 'fechaDelDictamen' | 'archivoId'
>;

const SIN_DICTAMEN: DatosDelDictamenDeMargen = {
  emisor: null,
  tipoDeEmisor: null,
  profesion: null,
  colegiado: null,
  esIndependiente: false,
  fechaDelDictamen: null,
  archivoId: null,
};

/** Los datos del dictamen solo viajan con un dictamen. */
function datosDelDictamen(edicion: EdicionDeMargen, archivoId: string | null): DatosDelDictamenDeMargen {
  if (edicion.respaldo !== 'dictamen') return SIN_DICTAMEN;
  return {
    emisor: textoONulo(edicion.emisor),
    tipoDeEmisor: edicion.tipoDeEmisor,
    profesion: textoONulo(edicion.profesion),
    colegiado: textoONulo(edicion.colegiado),
    esIndependiente: edicion.esIndependiente,
    fechaDelDictamen: edicion.fechaDelDictamen || null,
    archivoId,
  };
}

export function datosDeMargen(edicion: EdicionDeMargen, archivoId: string | null): DatosDeMargen {
  return {
    ...datosDelDictamen(edicion, archivoId),
    respaldo: edicion.respaldo,
    valeDesde: edicion.valeDesde,
    valeHasta: edicion.valeHasta || null,
    condiciones: textoONulo(edicion.condiciones),
    articulos: edicion.articulos.map((articulo) => ({
      articuloId: articulo.articuloId ?? '',
      bodegaId: articulo.bodegaId,
      porcentaje: String(articulo.porcentaje).trim(),
      conversion: textoONulo(articulo.conversion),
    })),
  };
}
