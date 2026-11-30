import type { ResultadoDeConteo } from './linea-de-inventario.js';
import type { EstadoDeActivo } from './tipos-de-activo.js';

/** Una línea del inventario con el estado actual del activo: lo que hace falta para proponer qué hacer. */
export interface LineaParaProponer {
  activoId: string;
  codigo: string;
  descripcion: string;
  resultado: ResultadoDeConteo;
  cantidadEsperada: number;
  cantidadEncontrada: number | null;
  localidadEncontradaId: string | null;
  estadoDelActivo: EstadoDeActivo;
  /** Las unidades que tiene hoy el activo (bajan cuando se divide para dar de baja una parte). */
  cantidadActual: number;
  localidadActualId: string | null;
}

/** Dar de baja por faltante; con `divide` solo una parte del grupo (primero se divide). */
export interface PropuestaDeBaja {
  tipo: 'baja';
  activoId: string;
  codigo: string;
  descripcion: string;
  cantidad: number;
  divide: boolean;
  causa: 'faltante_de_inventario';
}

/** Trasladar el activo a la localidad donde se encontró. */
export interface PropuestaDeTraslado {
  tipo: 'traslado';
  activoId: string;
  codigo: string;
  descripcion: string;
  localidadDestinoId: string;
}

export type PropuestaDeInventario = PropuestaDeBaja | PropuestaDeTraslado;

/** Las unidades que faltan hoy: todas si no se encontró, o las que le faltan para llegar a las encontradas. */
export function faltanteDe(linea: LineaParaProponer): number {
  if (linea.estadoDelActivo === 'dado_de_baja') return 0;
  if (linea.resultado === 'no_encontrado') return linea.cantidadActual;
  if (linea.resultado !== 'encontrado' || linea.cantidadEncontrada === null) return 0;
  return Math.max(0, linea.cantidadActual - linea.cantidadEncontrada);
}

/** Las unidades de más que se hallaron en un grupo: se anotan como sobrante al cerrar. */
export function sobranteDe(linea: Pick<LineaParaProponer, 'cantidadEsperada' | 'cantidadEncontrada'>): number {
  return Math.max(0, (linea.cantidadEncontrada ?? 0) - linea.cantidadEsperada);
}

/** El traslado que falta hacer: el activo se encontró en otra localidad y todavía no está allá. */
export function trasladoPendienteDe(linea: LineaParaProponer): string | null {
  const { resultado, localidadEncontradaId, localidadActualId, estadoDelActivo } = linea;
  if (resultado !== 'en_otra_ubicacion' || estadoDelActivo === 'dado_de_baja') return null;
  return localidadEncontradaId !== localidadActualId ? localidadEncontradaId : null;
}

function propuestasDe(linea: LineaParaProponer): PropuestaDeInventario[] {
  const { activoId, codigo, descripcion, cantidadActual } = linea;
  const faltante = faltanteDe(linea);
  const destino = trasladoPendienteDe(linea);
  const propuestas: PropuestaDeInventario[] = [];
  if (faltante > 0)
    propuestas.push({
      ...{ tipo: 'baja', activoId, codigo, descripcion },
      ...{ cantidad: faltante, divide: faltante < cantidadActual, causa: 'faltante_de_inventario' },
    });
  if (destino) propuestas.push({ tipo: 'traslado', activoId, codigo, descripcion, localidadDestinoId: destino });
  return propuestas;
}

/** Lo que el inventario cerrado propone hacer; cada propuesta se confirma después con el permiso de su acción. */
export function proponerAcciones(lineas: readonly LineaParaProponer[]): PropuestaDeInventario[] {
  return lineas.flatMap(propuestasDe);
}
