import { describe, expect, it } from 'vitest';

const VISTAS = import.meta.glob<string>('../../../**/*.vue', { query: '?raw', import: 'default', eager: true });

/** Un `<details>` con `open` enlazado, aunque antes traiga atributos con «>» entre comillas. */
const CON_OPEN_ENLAZADO = /<details(?:\s+[^\s=>]+(?:="[^"]*")?)*?\s+(?::|v-bind:|v-model:)open=/;

describe('ninguna sección se cierra sola mientras se escribe (NUM-2b)', () => {
  it('un <details> no enlaza `open`: lo que se abre por una condición va en DetallePlegable', () => {
    const conEnlace = Object.entries(VISTAS)
      .filter(([ruta, fuente]) => !ruta.endsWith('DetallePlegable.vue') && CON_OPEN_ENLAZADO.test(fuente))
      .map(([ruta]) => ruta);

    expect(Object.keys(VISTAS).length).toBeGreaterThan(500);
    expect(conEnlace).toEqual([]);
  });
});
