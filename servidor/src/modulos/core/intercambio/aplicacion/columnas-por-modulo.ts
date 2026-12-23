import type { Columna } from './columnas.js';

/** Si el recurso tiene columnas u opciones que solo sirven con otro módulo; sin ellas no hace falta preguntar cuáles hay. */
export const dependeDeModulos = (columnas: readonly Columna[]): boolean =>
  columnas.some((columna) => columna.requiereModulo || (columna.tipo === 'lista' && columna.modulosDeOpciones));

const tieneDato = (valor: unknown): boolean => valor !== null && valor !== undefined;

/**
 * Las columnas que se ofrecen con los módulos activos. Al exportar, `guardados` conserva la de un módulo apagado si
 * algún registro tiene el dato: lo que ya se escribió se sigue viendo.
 */
export function columnasActivas(
  columnas: readonly Columna[],
  activos: ReadonlySet<string>,
  guardados: readonly object[] = [],
): Columna[] {
  return columnas.filter(
    ({ requiereModulo, clave }) =>
      !requiereModulo ||
      activos.has(requiereModulo) ||
      guardados.some((registro) => tieneDato((registro as Record<string, unknown>)[clave])),
  );
}

function sinOpcionesApagadas(columna: Columna, activos: ReadonlySet<string>): Columna {
  if (columna.tipo !== 'lista' || !columna.modulosDeOpciones) return columna;
  const modulos = columna.modulosDeOpciones;
  const opciones = Object.entries(columna.opciones).filter(([valor]) => !modulos[valor] || activos.has(modulos[valor]));
  return { ...columna, opciones: Object.fromEntries(opciones) };
}

/** Las columnas de la plantilla: además, sus listas sin las opciones de un módulo apagado. */
export const columnasDeLaPlantilla = (columnas: readonly Columna[], activos: ReadonlySet<string>): Columna[] =>
  columnasActivas(columnas, activos).map((columna) => sinOpcionesApagadas(columna, activos));
