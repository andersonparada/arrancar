import { describe, expect, it } from 'vitest';
import { effectScope } from 'vue';
import { usarAvisoAlSalir } from './usar-aviso-al-salir';

/** `true` si al intentar salir el navegador preguntaría. */
function preguntaAlSalir(ventana: EventTarget): boolean {
  return !ventana.dispatchEvent(new Event('beforeunload', { cancelable: true }));
}

describe('aviso al salir', () => {
  it('pregunta solo con algo sin guardar y deja de hacerlo al cerrar la pantalla', () => {
    const ventana = new EventTarget();
    let lineas = 0;
    const pantalla = effectScope();
    pantalla.run(() => usarAvisoAlSalir(() => lineas > 0, ventana));

    expect(preguntaAlSalir(ventana)).toBe(false);
    lineas = 2;
    expect(preguntaAlSalir(ventana)).toBe(true);
    pantalla.stop();
    expect(preguntaAlSalir(ventana)).toBe(false);
  });
});
