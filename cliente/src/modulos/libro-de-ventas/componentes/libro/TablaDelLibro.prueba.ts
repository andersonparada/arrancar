import { createPinia } from 'pinia';
import { describe, expect, it } from 'vitest';
import { createSSRApp, h } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';
import { renderToString } from 'vue/server-renderer';
import type { LibroDelPeriodo } from '../../servicios/libro.api';
import TablaDelLibro from './TablaDelLibro.vue';

const columna = (campo: string, titulo: string) => ({ campo, titulo, esTexto: false });
const ANEXO = columna('notasDeAbono', 'Anexo: notas de abono (fuera de los totales)');

function pintar(columnas: LibroDelPeriodo['columnas']): Promise<string> {
  const libro = {
    periodo: '2026-11',
    tipoDeLibro: 'general',
    columnas,
    filas: [],
    resumen: { totales: Object.fromEntries(columnas.map(({ campo }) => [campo, '0.00'])) },
  } as unknown as LibroDelPeriodo;
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/', component: { render: h } } as never],
  });
  return renderToString(
    createSSRApp({ render: () => h(TablaDelLibro, { libro }) })
      .use(createPinia())
      .use(router),
  );
}

/** El texto de los encabezados que quedan pegados a la derecha. */
const fijos = (html: string) =>
  [...html.matchAll(/<th scope="col" class="([^"]*)"[^>]*>([^<]*)<\/th>/g)]
    .filter(([, clases]) => clases!.includes('sticky'))
    .map(([, , titulo]) => titulo!.trim());

describe('la columna fija del libro de ventas', () => {
  it('en el régimen general es el Total y no el anexo, que va al final', async () => {
    const html = await pintar([columna('ivaDebito', 'IVA débito fiscal'), columna('total', 'Total'), ANEXO]);

    expect(fijos(html)).toEqual(['Total']);
  });

  it('en el libro de ingresos es «Ingresos del mes»', async () => {
    const html = await pintar([
      columna('ingresos', 'Ingresos del mes'),
      columna('facturaEspecial', 'Ventas con factura especial'),
      ANEXO,
    ]);

    expect(fijos(html)).toEqual(['Ingresos del mes']);
  });
});
