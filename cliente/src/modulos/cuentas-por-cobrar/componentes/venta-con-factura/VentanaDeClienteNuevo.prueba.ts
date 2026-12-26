import { describe, expect, it, vi } from 'vitest';
import { createSSRApp, h } from 'vue';
import { renderToString, type SSRContext } from 'vue/server-renderer';
import { clienteNuevoDesde } from '../../composables/venta-con-factura/edicion-de-cliente-nuevo';
import BuscadorDeCliente from '../pagos-en-caja/BuscadorDeCliente.vue';
import VentanaDeClienteNuevo from './VentanaDeClienteNuevo.vue';

const buscador = (puedeRegistrar: boolean) =>
  renderToString(
    createSSRApp({
      render: () =>
        h(BuscadorDeCliente, { modelValue: 'xyz', resultados: [], buscando: false, buscado: true, puedeRegistrar }),
    }),
  );

describe('registrar al cliente desde la venta', () => {
  it('sin permisos no sale el botón y queda el texto de siempre', async () => {
    const html = await buscador(false);

    expect(html).not.toContain('Registrar cliente nuevo');
    expect(html).toContain('pida que lo registren en Clientes.');
  });

  it('con permisos sale el botón, que no envía la venta', async () => {
    const html = await buscador(true);

    expect(html).toContain('regístrelo aquí.');
    expect(html).toMatch(/<button[^>]*type="button"[^>]*>(?:(?!<\/button>).)*Registrar cliente nuevo/s);
  });

  it('la ventana sale fuera de la factura y con su propio formulario: Enter no registra la venta', async () => {
    vi.stubGlobal('document', { body: { style: {} }, activeElement: null, addEventListener: vi.fn() });
    vi.stubGlobal('window', { addEventListener: vi.fn() });
    const contexto: SSRContext = {};
    const props = { modelValue: clienteNuevoDesde('Juana'), errores: {}, enviando: false };

    const enSuSitio = await renderToString(createSSRApp({ render: () => h(VentanaDeClienteNuevo, props) }), contexto);

    expect(enSuSitio).not.toContain('<form');
    expect(contexto.teleports?.body).toContain('id="form-cliente-nuevo"');
    expect(contexto.teleports?.body).toContain('form="form-cliente-nuevo"');
    expect(contexto.teleports?.body).toContain('Lo demás se completa después en Clientes.');
  });
});
