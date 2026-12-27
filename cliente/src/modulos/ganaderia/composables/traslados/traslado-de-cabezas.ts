import type { SaldoDeCategoria } from '../../servicios/lotes.api';
import { nombreDeCategoria } from '../animales/textos-de-animales';
import { cabezasEscritas, textoDeCabezas } from '../cabezas/lotes-por-cabezas';

/** Lo que se escribe al llevar a otra finca un lote por cabezas. */
export interface EdicionDeCabezasQueViajan {
  /** Se va solo una parte: a un lote de la finca de destino. */
  parte: boolean;
  /** Cuántas se van de cada categoría. */
  partes: Record<string, string>;
  loteDeDestinoId: string | null;
  /** Lo que hoy tiene el lote elegido, para no pasarse. */
  saldos: SaldoDeCategoria[];
}

export const sinCabezasQueViajan = (): EdicionDeCabezasQueViajan => ({
  parte: false,
  partes: {},
  loteDeDestinoId: null,
  saldos: [],
});

export const lineasQueViajan = (edicion: EdicionDeCabezasQueViajan) =>
  Object.entries(edicion.partes)
    .map(([categoria, texto]) => ({ categoria, cabezas: cabezasEscritas(texto) ?? 0 }))
    .filter((linea) => linea.cabezas > 0);

export const totalQueViaja = (edicion: EdicionDeCabezasQueViajan): number =>
  lineasQueViajan(edicion).reduce((suma, linea) => suma + linea.cabezas, 0);

/** Lo que falta de la parte que se va; `null` si viaja el lote completo o ya está. */
export function faltaDeLaParte(edicion: EdicionDeCabezasQueViajan): string | null {
  if (!edicion.parte) return null;
  if (Object.values(edicion.partes).some((texto) => cabezasEscritas(texto) === null))
    return 'Escriba las cabezas con números enteros.';
  if (!totalQueViaja(edicion)) return 'Escriba cuántas cabezas se van.';
  const pasada = lineasQueViajan(edicion).find(
    (linea) => linea.cabezas > (edicion.saldos.find((s) => s.categoria === linea.categoria)?.cabezas ?? 0),
  );
  if (pasada) return `No hay tantas de ${nombreDeCategoria(pasada.categoria)} en el lote.`;
  return edicion.loteDeDestinoId ? null : 'Elija el lote de la finca de destino que las recibe.';
}

/** Lo que se agrega al traslado; la clave la pone quien guarda. */
export const datosDeCabezasQueViajan = (edicion: EdicionDeCabezasQueViajan) =>
  edicion.parte ? { lineas: lineasQueViajan(edicion), loteDeDestinoId: edicion.loteDeDestinoId ?? '' } : {};

export const textoDeLoQueViaja = (edicion: EdicionDeCabezasQueViajan, enElLote: number): string =>
  textoDeCabezas(edicion.parte ? totalQueViaja(edicion) : enElLote);
