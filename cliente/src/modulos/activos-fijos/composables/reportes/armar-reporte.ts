import { armarCuadro, armarRegistro } from './armado-de-libros';
import { armarDepreciacion, armarMovimientos } from './armado-de-periodo';
import { armarEnBodega, armarExistencias, armarPorUbicacion, armarRevision } from './armado-de-bienes';
import type { ResultadoDeReporte } from './tipos-de-reporte';

type Armador = (datos: never) => ResultadoDeReporte;

const ARMADORES: Record<string, Armador> = {
  registro: armarRegistro,
  depreciacion: armarDepreciacion,
  cuadro: armarCuadro,
  movimientos: armarMovimientos,
  totalmenteDepreciados: armarRevision,
  obras: armarRevision,
  porUbicacion: armarPorUbicacion,
  existencias: armarExistencias,
  enBodega: armarEnBodega,
};

export const RESULTADO_VACIO: ResultadoDeReporte = { lineas: [], totales: [], secciones: [] };

/** Convierte lo que respondió el servidor en tablas y totales; una clave que no existe es un error de programación. */
export function armarReporte(clave: string, datos: unknown): ResultadoDeReporte {
  const armador = ARMADORES[clave];
  if (!armador) throw new Error(`No hay armado para el reporte «${clave}».`);
  return armador(datos as never);
}

/** Si el reporte no trajo ninguna fila, la pantalla muestra el estado vacío en vez de tablas sin nada. */
export const estaVacio = (resultado: ResultadoDeReporte): boolean =>
  resultado.secciones.length > 0 && (resultado.secciones[0]?.filas.length ?? 0) === 0;
