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
  it.each([true, false])(
    'la fila se parte: los campos llenan un renglón y el sexo baja (con nombre: %s)',
    async (conNombre) => {
      const html = await pintar(conNombre);
      expect(clasesDeLaFila(html)).toEqual(expect.arrayContaining(['flex-wrap', 'sm:flex-nowrap']));
      expect(html).toContain('basis-[calc(100%-2.25rem)]');
      expect(html).toContain('sm:basis-0');
    },
  );

  it('el nombre solo se pide en caballos, burros y mulas', async () => {
    expect(await pintar(true)).toContain('Nombre');
    expect(await pintar(false)).not.toContain('Nombre');
  });
});
