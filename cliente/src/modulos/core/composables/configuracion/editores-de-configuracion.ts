import type { Component } from 'vue';
import type { DefinicionModuloCliente } from '../../tipos';

/** El cargador del editor propio de una variable, si algún módulo lo aporta; `null` si usa el campo común. */
export function editorDeConfiguracion(
  modulos: readonly DefinicionModuloCliente[],
  clave: string,
): (() => Promise<{ default: Component }>) | null {
  for (const modulo of modulos) {
    const cargador = modulo.editoresDeConfiguracion?.[clave];
    if (cargador) return cargador;
  }
  return null;
}
