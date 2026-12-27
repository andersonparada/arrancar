import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { describe, expect, it } from 'vitest';
import type { FilaDeAnimalComprado } from '../../composables/salidas/edicion-de-compra';
import FilasDeAnimalesComprados from './FilasDeAnimalesComprados.vue';

const filas: FilaDeAnimalComprado[] = [{ clave: 1, arete: '', nombre: '', sexo: 'hembra', categoria: '' }];
const pintar = (conNombre: boolean) =>
  renderToString(createSSRApp({ render: () => h(FilasDeAnimalesComprados, { modelValue: filas, conNombre }) }));
const clasesDeLaFila = (html: string) => /<li class="([^"]*)"/.exec(html)![1]!.split(' ');

describe('las filas de los animales comprados en un celular', () => {
  it('con nombre, la fila se parte: arete y nombre llenan un renglón y el sexo baja', async () => {
    const html = await pintar(true);
    expect(clasesDeLaFila(html)).toEqual(expect.arrayContaining(['flex-wrap', 'sm:flex-nowrap']));
    expect(html).toContain('basis-[calc(100%-2.25rem)]');
    expect(html).toContain('sm:basis-0');
  });

  it('sin nombre (bovinos y búfalos) sigue en un solo renglón', async () => {
    const html = await pintar(false);
    expect(clasesDeLaFila(html)).not.toContain('flex-wrap');
    expect(html).not.toContain('basis-[calc');
    expect(html).not.toContain('ml-auto');
  });
});
