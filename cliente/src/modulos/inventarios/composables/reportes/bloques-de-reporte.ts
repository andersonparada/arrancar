import type {
  CeldaDeReporte,
  ColumnaDeReporte,
  FilaDeReporte,
  TipoDeColumnaDeReporte,
} from '../../servicios/reportes.api';

/** Las filas seguidas que comparten grupo (clase de la SAT, causa, tipo…), para ponerles un título. */
export interface BloqueDeReporte {
  grupo: string | null;
  filas: FilaDeReporte[];
}

/** Parte las filas en bloques cada vez que cambia el grupo; sin grupos todo queda en un solo bloque. */
export function bloquesDeReporte(filas: FilaDeReporte[]): BloqueDeReporte[] {
  const bloques: BloqueDeReporte[] = [];
  for (const fila of filas) {
    const ultimo = bloques[bloques.length - 1];
    if (ultimo && ultimo.grupo === fila.grupo) ultimo.filas.push(fila);
    else bloques.push({ grupo: fila.grupo, filas: [fila] });
  }
  return bloques;
}

const NUMERICAS: TipoDeColumnaDeReporte[] = ['cantidad', 'costo', 'dinero', 'entero'];

/** Las cifras van a la derecha para que se lean en columna. */
export const esColumnaNumerica = (columna: ColumnaDeReporte): boolean => NUMERICAS.includes(columna.tipo);

/** ¿La celda no tiene nada que mostrar? (`null` o texto vacío). */
export const celdaVacia = (celda: CeldaDeReporte | undefined): boolean =>
  celda === null || celda === undefined || celda === '';

const FECHA_ISO = /\b\d{4}-\d{2}-\d{2}\b/g;

/** El servidor escribe las fechas del encabezado como «aaaa-mm-dd»; se muestran con el formato de la empresa. */
export const encabezadoLegible = (
  encabezado: Array<{ etiqueta: string; valor: string }>,
  formatear: (fecha: string) => string,
) => encabezado.map(({ etiqueta, valor }) => ({ etiqueta, valor: valor.replace(FECHA_ISO, formatear) }));

/** Las líneas del encabezado de impresión: «Etiqueta: valor». */
export const lineasDeEncabezado = (encabezado: Array<{ etiqueta: string; valor: string }>): string[] =>
  encabezado.map(({ etiqueta, valor }) => `${etiqueta}: ${valor}`);
