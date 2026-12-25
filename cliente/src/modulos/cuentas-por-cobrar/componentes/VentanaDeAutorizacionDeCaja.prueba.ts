import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createSSRApp, h } from 'vue';
import { renderToString, type SSRContext } from 'vue/server-renderer';
import type { AccionAutorizable } from '../servicios/tipos-de-caja';
import VentanaDeAutorizacionDeCaja from './VentanaDeAutorizacionDeCaja.vue';

const FRASE = 'Si usted es la única persona con ese permiso, escriba los suyos.';

/** La ventana se pinta fuera de su sitio (en `body`): se lee de lo teletransportado. */
async function pintar(props: { accion: AccionAutorizable }): Promise<string> {
  const comunes = { abierta: true, resumen: 'registrar esta devolución', mensaje: '', enviando: false };
  const ventana = () =>
    h(VentanaDeAutorizacionDeCaja, { ...comunes, ...props, modelValue: { usuario: '', contrasena: '' } });
  const contexto: SSRContext = {};
  await renderToString(createSSRApp({ render: ventana }), contexto);
  return String(contexto.teleports?.body);
}

describe('la ventana de la segunda persona', () => {
  // La ventana abierta toma el teclado y el desplazamiento de la página; sin navegador, basta un documento de mentira.
  beforeEach(() => {
    const documento = { body: { style: {} }, activeElement: null, addEventListener: vi.fn() };
    vi.stubGlobal('document', documento);
  });

  it('en una devolución solo pide a otra persona', async () => {
    const html = await pintar({ accion: 'devolver_saldo_directo' });

    expect(html).toContain('otra persona con permiso debe autorizarlo');
    expect(html).not.toContain(FRASE);
  });

  it('donde la acción lo admite, dice que el único con el permiso escriba los suyos', async () => {
    expect(await pintar({ accion: 'retiro' })).toContain(FRASE);
  });
});
