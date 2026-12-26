import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createSSRApp, h } from 'vue';
import { renderToString, type SSRContext } from 'vue/server-renderer';
import type { AccionConMonto } from '../servicios/autorizaciones.api';
import VentanaDeAutorizacion from './VentanaDeAutorizacion.vue';

/** La ventana se pinta fuera de su sitio (en `body`): se lee de lo teletransportado. */
async function pintar(accion: AccionConMonto): Promise<string> {
  const ventana = () =>
    h(VentanaDeAutorizacion, { accion, monto: '10.00', enviando: false, errores: {}, cajaId: null });
  const contexto: SSRContext = {};
  await renderToString(createSSRApp({ render: ventana }).use(createPinia()), contexto);
  return String(contexto.teleports?.body).replace(/\s+/g, ' ');
}

describe('la ventana de autorización del mostrador', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    const documento = { body: { style: {} }, activeElement: null, addEventListener: vi.fn() };
    vi.stubGlobal('document', documento);
  });

  it('donde se exige otra persona no dice que escriba los suyos', async () => {
    const html = await pintar('aceptar_devolucion');

    expect(html).not.toContain('escriba los suyos');
    expect(html).toContain('tiene que ser otra persona');
  });

  it('donde la acción lo admite, sí lo dice', async () => {
    expect(await pintar('descuento')).toContain('escriba los suyos');
  });
});
