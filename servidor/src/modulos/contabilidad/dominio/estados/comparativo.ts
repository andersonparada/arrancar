import type { FilaDeEstado, SeccionDeEstado } from './estado.js';

/** Una línea con el importe del período y el del período comparado (el año anterior). */
export interface FilaComparativa {
  clave: string;
  nombre: string;
  actualCentavos: number;
  anteriorCentavos: number;
}

export interface SeccionComparativa {
  clave: string;
  nombre: string;
  filas: FilaComparativa[];
  actualCentavos: number;
  anteriorCentavos: number;
}

/**
 * Junta dos listas de líneas por su clave (primero las del período actual, en su orden, y luego las que solo tenía el
 * anterior). Con `sinCeros` se quitan las que están en cero en los dos períodos.
 */
export function unirFilas(
  actual: readonly FilaDeEstado[],
  anterior: readonly FilaDeEstado[],
  sinCeros = false,
): FilaComparativa[] {
  const claves = [...new Set([...actual, ...anterior].map((fila) => fila.clave))];
  const filas = claves.map((clave) => {
    const a = actual.find((fila) => fila.clave === clave);
    const b = anterior.find((fila) => fila.clave === clave);
    return {
      clave,
      nombre: (a ?? b)!.nombre,
      actualCentavos: a?.importeCentavos ?? 0,
      anteriorCentavos: b?.importeCentavos ?? 0,
    };
  });
  return sinCeros ? filas.filter((fila) => fila.actualCentavos !== 0 || fila.anteriorCentavos !== 0) : filas;
}

/** Junta las secciones de dos períodos por su clave: las del actual primero. */
export function unirSecciones(
  actual: readonly SeccionDeEstado[],
  anterior: readonly SeccionDeEstado[],
  sinCeros = false,
): SeccionComparativa[] {
  const vacia = (seccion: SeccionDeEstado): SeccionDeEstado => ({ ...seccion, filas: [], totalCentavos: 0 });
  return actual.map((seccion) => {
    const previa = anterior.find((s) => s.clave === seccion.clave) ?? vacia(seccion);
    return {
      clave: seccion.clave,
      nombre: seccion.nombre,
      filas: unirFilas(seccion.filas, previa.filas, sinCeros),
      actualCentavos: seccion.totalCentavos,
      anteriorCentavos: previa.totalCentavos,
    };
  });
}
