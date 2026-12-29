import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { entradasDeIntereses, rutasDeIntereses } from '../../intereses-del-modulo';
import { usarVerIntereses } from './usar-resumen-de-intereses';

/** Con el interés por mora apagado (de fábrica) las pantallas no piden ni ofrecen nada. */
describe('el interés por mora apagado', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('no muestra el interés en la ficha, el estado de cuenta ni al cobrar', () => {
    expect(usarVerIntereses().value).toBe(false);
  });

  it('su menú y sus direcciones exigen la función encendida', () => {
    const funcion = 'cuentas-por-cobrar.funciones.intereses';
    expect(entradasDeIntereses.map((entrada) => entrada.requiereFuncion)).toEqual([funcion]);
    expect(rutasDeIntereses.map((ruta) => ruta.meta?.requiereFuncion)).toEqual([funcion, funcion]);
  });
});
