import { createPinia } from 'pinia';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { describe, expect, it, vi } from 'vitest';
import { edicionDeTrasladoNuevo } from '../../composables/traslados/edicion-de-traslado';
import CamposDeTraslado from './CamposDeTraslado.vue';

describe('mover una parte de un lote', () => {
  it('pide primero la finca de destino y después el lote que las recibe', async () => {
    // Los selectores escuchan el desplazamiento de la ventana; en el servidor de pruebas no hay.
    vi.stubGlobal('window', { addEventListener: () => undefined, removeEventListener: () => undefined });
    const pantalla = createSSRApp({
      render: () =>
        h(
          CamposDeTraslado,
          {
            modelValue: edicionDeTrasladoNuevo(),
            errores: {},
            fincas: [],
            potreros: [],
            cruzaDeFinca: false,
            sinPotrero: true,
          },
          { 'despues-de-la-finca': () => h('p', 'Lote que las recibe') },
        ),
    });

    const html = await renderToString(pantalla.use(createPinia()));

    expect(html.indexOf('Finca de destino')).toBeGreaterThan(-1);
    expect(html.indexOf('Lote que las recibe')).toBeGreaterThan(html.indexOf('Finca de destino'));
    expect(html.indexOf('Lote que las recibe')).toBeLessThan(html.indexOf('Fecha del movimiento'));
  });
});
