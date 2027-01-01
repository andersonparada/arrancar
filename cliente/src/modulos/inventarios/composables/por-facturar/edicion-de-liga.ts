import { sumarDecimales } from '../compartido/cantidades';
import type { DatosDeLiga, EntradaPorFacturar } from '../../servicios/por-facturar.api';
import { esCantidad } from './edicion-de-me-llego';

/** Algo de una entrada que la factura puede cubrir. */
export interface Cubrible {
  movimientoId: string;
  articuloId: string;
  articuloNombre: string;
  unidadNombre: string;
  numero: number;
  fecha: string;
  vale: string | null;
  porFacturar: string;
}

export interface LineaPorLigar {
  lineaId: string;
  descripcion: string;
  costo: string;
  elegidas: string[];
  cantidadFacturada: string;
}

export function cubribles(entradas: EntradaPorFacturar[]): Cubrible[] {
  return entradas.flatMap((entrada) =>
    entrada.porFacturar
      .filter((p) => Number(p.porFacturar) > 0)
      .map((p) => {
        const renglon = entrada.renglones.find((r) => r.movimientoId === p.movimientoId);
        return {
          ...{ movimientoId: p.movimientoId, articuloId: p.articuloId, porFacturar: p.porFacturar },
          ...{ numero: entrada.numero, fecha: entrada.fecha, vale: entrada.numeroDeVale },
          articuloNombre: renglon?.articuloNombre ?? '',
          unidadNombre: renglon?.unidadBaseNombre ?? '',
        };
      }),
  );
}

/**
 * Lo que la línea aún puede marcar: una línea cubre un solo producto, y lo que otra línea ya cubre no se repite.
 */
export function disponibles(todos: Cubrible[], lineas: LineaPorLigar[], linea: LineaPorLigar): Cubrible[] {
  const deOtras = new Set(lineas.filter((l) => l !== linea).flatMap((l) => l.elegidas));
  const propio = todos.find((c) => linea.elegidas.includes(c.movimientoId))?.articuloId;
  return todos.filter((c) => !deOtras.has(c.movimientoId) && (!propio || c.articuloId === propio));
}

/** Marca o desmarca, y propone como facturado lo que suman las entradas marcadas. */
export function alternarCubrible(todos: Cubrible[], linea: LineaPorLigar, movimientoId: string): LineaPorLigar {
  const elegidas = linea.elegidas.includes(movimientoId)
    ? linea.elegidas.filter((id) => id !== movimientoId)
    : [...linea.elegidas, movimientoId];
  const pendientes = todos.filter((c) => elegidas.includes(c.movimientoId)).map((c) => c.porFacturar);
  const suma = pendientes.length ? sumarDecimales(pendientes, 4)! : '';
  return { ...linea, elegidas, cantidadFacturada: suma.replace(/\.?0+$/, '') };
}

export const lineasElegidas = (lineas: LineaPorLigar[]): LineaPorLigar[] => lineas.filter((l) => l.elegidas.length);

export function erroresDeLiga(lineas: LineaPorLigar[]): Record<string, string> {
  const errores: Record<string, string> = {};
  if (!lineasElegidas(lineas).length) errores.lineas = 'Marque qué entradas cubre alguna línea de la factura.';
  for (const linea of lineasElegidas(lineas))
    if (!esCantidad(linea.cantidadFacturada)) errores[linea.lineaId] = 'Escriba cuánto factura esta línea.';
  return errores;
}

export const datosDeLiga = (
  documentoDeCompraId: string,
  lineas: LineaPorLigar[],
  { clave, motivo }: { clave: string; motivo: string },
): DatosDeLiga => ({
  claveDeIdempotencia: clave,
  documentoDeCompraId,
  motivoDeLaDiferencia: motivo.trim() || null,
  lineas: lineasElegidas(lineas).map((l) => ({
    lineaId: l.lineaId,
    cantidadFacturada: l.cantidadFacturada.trim(),
    entradas: l.elegidas.map((movimientoId) => ({ movimientoId })),
  })),
});
