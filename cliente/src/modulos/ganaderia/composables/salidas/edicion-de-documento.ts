import { PDF_O_FOTO, problemaDelDocumento } from '@/modulos/core/utilidades/documentos';
import type { ClaseDeDocumento, DatosDeDocumento } from '../../servicios/documentos-de-respaldo.api';
import { hoyEnIso } from '../animales/edicion-de-animal';
import { NOMBRES_DE_CLASE_DE_DOCUMENTO } from './textos-de-salidas';

/** Lo que se escribe al agregar un documento de respaldo y, si ya se tiene, su archivo. */
export interface EdicionDeDocumento {
  abierta: boolean;
  clase: ClaseDeDocumento | null;
  numero: string;
  fecha: string;
  emitidoPor: string;
  archivo: File | null;
}

export const documentoNuevo = (hoy: string = hoyEnIso()): EdicionDeDocumento => ({
  abierta: false,
  clase: null,
  numero: '',
  fecha: hoy,
  emitidoPor: '',
  archivo: null,
});

/** Las clases de papel que se pueden elegir, por nombre. */
export const opcionesDeClaseDeDocumento = (): { valor: ClaseDeDocumento; texto: string }[] =>
  (Object.entries(NOMBRES_DE_CLASE_DE_DOCUMENTO) as [ClaseDeDocumento, string][])
    .map(([valor, texto]) => ({ valor, texto }))
    .sort((a, b) => a.texto.localeCompare(b.texto, 'es'));

function erroresDelArchivo(archivo: File | null): Record<string, string> {
  const problema = archivo && problemaDelDocumento(archivo, PDF_O_FOTO);
  return problema ? { archivo: problema } : {};
}

/** Los errores por campo que se pueden detectar sin preguntar al servidor. */
export function erroresDeDocumento(edicion: EdicionDeDocumento): Record<string, string> {
  const errores: Record<string, string> = {};
  if (!edicion.clase) errores.clase = 'Elija qué clase de papel es.';
  if (!edicion.numero.trim()) errores.numero = 'Escriba el número del papel (hasta 60 letras).';
  else if (edicion.numero.trim().length > 60) errores.numero = 'El número lleva hasta 60 letras.';
  if (!edicion.fecha) errores.fecha = 'Escriba la fecha del papel.';
  if (!edicion.emitidoPor.trim())
    errores.emitidoPor = 'Escriba quién lo emitió: el notario, el veterinario, la autoridad…';
  else if (edicion.emitidoPor.trim().length > 120) errores.emitidoPor = 'Quien lo emitió lleva hasta 120 letras.';
  return { ...errores, ...erroresDelArchivo(edicion.archivo) };
}

/** Lo que se manda al servidor; `null` si aún falta algo. */
export function datosDeDocumento(edicion: EdicionDeDocumento): DatosDeDocumento | null {
  if (Object.keys(erroresDeDocumento(edicion)).length || !edicion.clase) return null;
  return {
    clase: edicion.clase,
    numero: edicion.numero.trim(),
    fecha: edicion.fecha,
    emitidoPor: edicion.emitidoPor.trim(),
  };
}
