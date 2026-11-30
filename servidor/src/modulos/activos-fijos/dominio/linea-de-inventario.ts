import { InventarioInvalido } from './errores-de-inventario.js';

export const RESULTADOS_DE_CONTEO = ['pendiente', 'encontrado', 'no_encontrado', 'en_otra_ubicacion'] as const;
export type ResultadoDeConteo = (typeof RESULTADOS_DE_CONTEO)[number];

export const ESTADOS_FISICOS = ['bueno', 'regular', 'malo'] as const;
export type EstadoFisico = (typeof ESTADOS_FISICOS)[number];

const OBSERVACION_MAXIMA = 300;

/** Un activo de la lista del inventario y lo que se halló al contarlo (diseño §5.13). */
export interface LineaDeInventario {
  inventarioId: string;
  activoId: string;
  resultado: ResultadoDeConteo;
  /** Dónde se encontró, solo si `en_otra_ubicacion`. */
  localidadEncontradaId: string | null;
  estadoFisico: EstadoFisico | null;
  observacion: string | null;
  contadoEn: Date | null;
  contadoPor: string | null;
  leidoPorQr: boolean;
  /** Las unidades que tenía el activo al abrir el inventario. */
  cantidadEsperada: number;
  /** Solo en los grupos (más de una unidad) y con resultado `encontrado`. */
  cantidadEncontrada: number | null;
}

/** Lo que dice quien cuenta: el resultado (nunca `pendiente`) y sus datos. */
export interface ConteoDeActivo {
  resultado: Exclude<ResultadoDeConteo, 'pendiente'>;
  cantidadEncontrada?: number | null;
  localidadEncontradaId?: string | null;
  estadoFisico?: EstadoFisico | null;
  observacion?: string | null;
  leidoPorQr?: boolean;
}

/** Quién y cuándo contó. */
export interface AutorDelConteo {
  usuarioId: string;
  ahora: Date;
}

/** La línea nueva de un activo que todavía no se cuenta. */
export function lineaPendiente(datos: { inventarioId: string; activoId: string; cantidad: number }): LineaDeInventario {
  const { inventarioId, activoId, cantidad } = datos;
  return {
    ...{ inventarioId, activoId },
    resultado: 'pendiente',
    localidadEncontradaId: null,
    estadoFisico: null,
    observacion: null,
    contadoEn: null,
    contadoPor: null,
    leidoPorQr: false,
    cantidadEsperada: cantidad,
    cantidadEncontrada: null,
  };
}

function exigirCantidad(linea: LineaDeInventario, conteo: ConteoDeActivo): number | null {
  const { cantidadEncontrada = null } = conteo;
  if (conteo.resultado !== 'encontrado' || linea.cantidadEsperada === 1) {
    if (cantidadEncontrada !== null) throw new InventarioInvalido('La cantidad encontrada solo se pide en los grupos.');
    return null;
  }
  if (cantidadEncontrada === null || !Number.isInteger(cantidadEncontrada) || cantidadEncontrada < 1)
    throw new InventarioInvalido(
      'Escriba cuántas unidades se encontraron (al menos 1; si no se halló ninguna, márquelo como no encontrado).',
    );
  return cantidadEncontrada;
}

function exigirLocalidad(conteo: ConteoDeActivo): string | null {
  const { localidadEncontradaId = null } = conteo;
  if ((conteo.resultado === 'en_otra_ubicacion') !== (localidadEncontradaId !== null))
    throw new InventarioInvalido('Diga en qué localidad se encontró solo si el activo está en otra ubicación.');
  return localidadEncontradaId;
}

function observacionLimpia(observacion: string | null | undefined): string | null {
  const limpia = observacion?.trim() ?? '';
  if (limpia.length > OBSERVACION_MAXIMA)
    throw new InventarioInvalido(`La observación no puede pasar de ${OBSERVACION_MAXIMA} caracteres.`);
  return limpia === '' ? null : limpia;
}

/**
 * Anota el conteo en la línea (se puede volver a contar: queda lo último).
 * @throws InventarioInvalido si falta o sobra la cantidad (solo los grupos la llevan) o la localidad encontrada, o la
 * observación es muy larga.
 */
export function contarLinea(
  linea: LineaDeInventario,
  conteo: ConteoDeActivo,
  autor: AutorDelConteo,
): LineaDeInventario {
  return {
    ...linea,
    resultado: conteo.resultado,
    cantidadEncontrada: exigirCantidad(linea, conteo),
    localidadEncontradaId: exigirLocalidad(conteo),
    estadoFisico: conteo.estadoFisico ?? null,
    observacion: observacionLimpia(conteo.observacion),
    leidoPorQr: conteo.leidoPorQr ?? false,
    contadoEn: autor.ahora,
    contadoPor: autor.usuarioId,
  };
}

/** Deja la línea como no encontrada al cerrar sin haberla contado. */
export function dejarComoNoEncontrada(linea: LineaDeInventario, autor: AutorDelConteo): LineaDeInventario {
  return { ...linea, resultado: 'no_encontrado', contadoEn: autor.ahora, contadoPor: autor.usuarioId };
}
