import type { DatosDeCorreccion } from '../../servicios/correcciones.api';
import type { ProductoDeLote } from '../../servicios/lotes.api';
import { aDiezmilesimas, esCantidad, sinCeros } from '../cantidades';
import { resumenDeCambio } from './textos-de-correccion';

/** Un producto del lote: lo anotado (lo que rige hoy) y, si estaba mal, lo correcto. */
export interface FilaPorCorregir {
  articuloId: string;
  nombre: string;
  unidadNombre: string;
  anotado: string;
  correcto: string;
}

export interface EdicionDeCorreccion {
  filas: FilaPorCorregir[];
  motivo: string;
  comprobacion: string;
}

export const edicionNueva = (): EdicionDeCorreccion => ({ filas: [], motivo: '', comprobacion: '' });

export const filasDe = (productos: readonly ProductoDeLote[]): FilaPorCorregir[] =>
  productos.map((p) => ({
    ...{ articuloId: p.articuloId, nombre: p.articuloNombre, unidadNombre: p.unidadNombre },
    ...{ anotado: sinCeros(p.cantidadBuena), correcto: '' },
  }));

const cambio = ({ anotado, correcto }: FilaPorCorregir): boolean =>
  esCantidad(correcto) && aDiezmilesimas(correcto) !== aDiezmilesimas(anotado);

/** Solo lo que estaba mal: es lo único que se envía. */
export const cambiosDe = (filas: readonly FilaPorCorregir[]): FilaPorCorregir[] => filas.filter(cambio);

export const resumenDeFila = (fila: FilaPorCorregir): string | null =>
  cambio(fila) ? resumenDeCambio({ ...fila, cantidadAnterior: fila.anotado, cantidadCorrecta: fila.correcto }) : null;

const malEscrita = ({ correcto }: FilaPorCorregir): boolean =>
  correcto !== '' && (!esCantidad(correcto) || aDiezmilesimas(correcto) <= 0);

export const campoDe = (articuloId: string): string => `correcto.${articuloId}`;

const deLasFilas = (filas: readonly FilaPorCorregir[]): [string, string][] => {
  const malas = filas.filter(malEscrita);
  if (malas.length) {
    return malas.map((f) => [campoDe(f.articuloId), 'Escriba un número mayor que cero, con hasta 4 decimales.']);
  }
  return cambiosDe(filas).length ? [] : [['productos', 'Escriba el peso correcto de lo que está mal.']];
};

/** Lo que impide enviar la solicitud, por campo; vacío si está completa. */
export function faltaParaPedir({ filas, motivo, comprobacion }: EdicionDeCorreccion): Record<string, string> {
  const faltas = deLasFilas(filas);
  if (!motivo.trim()) faltas.push(['motivo', 'Escriba qué pasó.']);
  if (!comprobacion.trim()) faltas.push(['comprobacion', 'Escriba cómo supo cuál es el peso correcto.']);
  return Object.fromEntries(faltas);
}

export const datosDeCorreccion = (edicion: EdicionDeCorreccion, claveDeCaptura: string): DatosDeCorreccion => ({
  claveDeCaptura,
  motivo: edicion.motivo.trim(),
  comprobacion: edicion.comprobacion.trim(),
  productos: cambiosDe(edicion.filas).map((f) => ({ articuloId: f.articuloId, cantidadCorrecta: f.correcto })),
});
