import { textoONulo } from '@/modulos/core/utilidades/edicion';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { DatosDeDivision, DatosDeSeparacion, Division } from '../../servicios/divisiones.api';
import { cantidadEscrita } from '../activos/cantidad-parcial';

/** Lo que se escribe al separar una parte de un activo agrupado en un activo nuevo. */
export interface EdicionDeDivision {
  /** Las piezas del activo hoy; no se escribe. */
  cantidadTotal: number;
  cantidad: string | number;
  fecha: string;
  motivo: string;
  codigo: string;
}

/** Lo que se escribe al separar un activo de N piezas en activos de una. Los códigos, uno por renglón. */
export interface EdicionDeSeparacion {
  cantidadTotal: number;
  fecha: string;
  motivo: string;
  codigos: string;
}

export const edicionDeDivisionNueva = (hoy: string, cantidadTotal: number): EdicionDeDivision => ({
  cantidadTotal,
  cantidad: '',
  fecha: hoy,
  motivo: '',
  codigo: '',
});

export const edicionDeSeparacionNueva = (hoy: string, cantidadTotal: number): EdicionDeSeparacion => ({
  cantidadTotal,
  fecha: hoy,
  motivo: '',
  codigos: '',
});

/** Los códigos escritos, uno por renglón, sin renglones vacíos. */
export const codigosEscritos = (texto: string): string[] =>
  texto
    .split('\n')
    .map((codigo) => codigo.trim())
    .filter(Boolean);

/** Lo que falla antes de mandar, por campo y con cómo corregirlo; el servidor revisa igual. */
export function erroresDeDivision(edicion: EdicionDeDivision): Record<string, string> {
  const errores: Record<string, string> = {};
  const cantidad = cantidadEscrita(edicion.cantidad);
  if (cantidad === null || cantidad >= edicion.cantidadTotal)
    errores.cantidad = `Escriba cuántas piezas se separan, de 1 a ${edicion.cantidadTotal - 1}: el activo original conserva el resto.`;
  if (!edicion.fecha) errores.fecha = 'Elija la fecha de la división.';
  if (!edicion.motivo.trim())
    errores.motivo = 'Escriba el motivo (por ejemplo: «Se envían 3 equipos a la finca Norte»).';
  return errores;
}

/** Lo que falla al separar en unidades: no puede haber más códigos que activos nuevos. */
export function erroresDeSeparacion(edicion: EdicionDeSeparacion): Record<string, string> {
  const errores: Record<string, string> = {};
  const nuevos = edicion.cantidadTotal - 1;
  if (!edicion.fecha) errores.fecha = 'Elija la fecha de la separación.';
  if (!edicion.motivo.trim()) errores.motivo = 'Escriba el motivo de la separación.';
  if (codigosEscritos(edicion.codigos).length > nuevos)
    errores.codigos = `Se crean ${nuevos} activos nuevos: escriba ${nuevos} códigos o menos.`;
  return errores;
}

export const datosDeDivision = (edicion: EdicionDeDivision): DatosDeDivision => ({
  cantidad: cantidadEscrita(edicion.cantidad) ?? 0,
  fecha: edicion.fecha,
  motivo: edicion.motivo.trim(),
  codigo: textoONulo(edicion.codigo),
});

export const datosDeSeparacion = (edicion: EdicionDeSeparacion): DatosDeSeparacion => ({
  fecha: edicion.fecha,
  motivo: edicion.motivo.trim(),
  codigos: codigosEscritos(edicion.codigos),
});

/** Lo que pasará al dividir, para confirmar: qué se reparte, qué queda y que se puede deshacer. */
export function mensajeDeDivision(descripcionDelActivo: string, edicion: EdicionDeDivision): string {
  const separadas = cantidadEscrita(edicion.cantidad) ?? 0;
  const codigo = edicion.codigo.trim()
    ? `con el código ${edicion.codigo.trim()}`
    : 'con el siguiente código disponible';
  return (
    `De ${descripcionDelActivo} se separan ${separadas} de las ${edicion.cantidadTotal} piezas en un activo nuevo, ${codigo}, ` +
    `con fecha ${formatearFecha(edicion.fecha)}. El activo original se queda con ${edicion.cantidadTotal - separadas}. ` +
    'El costo, la depreciación acumulada y el valor residual se reparten en proporción a las piezas; lo que sobra por redondeo queda en el original. ' +
    'Se puede anular mientras el activo nuevo no tenga movimientos.'
  );
}

/** Lo que pasará al separar en unidades. */
export function mensajeDeSeparacion(descripcionDelActivo: string, edicion: EdicionDeSeparacion): string {
  const total = edicion.cantidadTotal;
  return (
    `${descripcionDelActivo} se separa en ${total} activos de una pieza: el original se queda con una y se crean ${total - 1} activos nuevos, ` +
    `con fecha ${formatearFecha(edicion.fecha)}. Los códigos que no escriba se proponen solos. ` +
    'El costo, la depreciación acumulada y el valor residual se reparten en partes iguales. Cada separación se puede anular después, de la última a la primera.'
  );
}

/** Lo que pasará al anular una división, para quien confirma. */
export function mensajeDeAnulacionDeDivision(division: Division): string {
  return (
    `Se anula la división que separó ${division.cantidadSeparada} piezas en el activo ${division.codigoDelActivoNuevo}: ` +
    'el activo nuevo desaparece y sus piezas, su costo y su depreciación vuelven al activo original. Solo se puede si el activo nuevo no tiene movimientos.'
  );
}

/** Cómo se llama el origen de una división en la lista. */
export const CAUSAS_DE_DIVISION: Record<Division['causa'], string> = {
  manual: 'División a mano',
  separar_en_unidades: 'Separado en unidades',
  traslado: 'Traslado parcial',
  baja: 'Baja parcial',
  inventario: 'Inventario',
};

/** Cómo se ve una división en la ficha de uno de sus dos activos, y a dónde lleva su enlace. */
export interface PresentacionDeDivision {
  /** `true` si la ficha es la del activo original; `false` si es la del activo nuevo. */
  esOrigen: boolean;
  titulo: string;
  textoDelEnlace: string;
  /** El otro activo de la división; `null` si el nuevo ya no existe (división anulada). */
  activoDelEnlace: string | null;
  /** Anular se ofrece solo en divisiones vigentes (el permiso lo revisa `v-permiso`; el servidor, las reglas). */
  puedeOfrecerAnular: boolean;
}

export function presentacionDeDivision(division: Division, activoId: string): PresentacionDeDivision {
  const esOrigen = division.activoOrigenId === activoId;
  const vigente = division.estado === 'vigente';
  return {
    esOrigen,
    titulo: esOrigen ? `Activo nuevo ${division.codigoDelActivoNuevo}` : 'Separado de otro activo',
    textoDelEnlace: esOrigen ? `Ver activo nuevo ${division.codigoDelActivoNuevo}` : 'Ver el activo original',
    activoDelEnlace: esOrigen ? division.activoNuevoId : division.activoOrigenId,
    puedeOfrecerAnular: vigente,
  };
}

/** A qué ficha ir después de anular: el activo nuevo desaparece, así que desde él se vuelve al original. */
export function fichaTrasAnular(division: Division, activoId: string): string | null {
  return division.activoNuevoId === activoId ? division.activoOrigenId : null;
}
