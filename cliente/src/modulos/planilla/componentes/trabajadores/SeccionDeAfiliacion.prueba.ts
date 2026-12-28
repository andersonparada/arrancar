import { createPinia, setActivePinia } from 'pinia';
import { describe, expect, it, vi } from 'vitest';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { createMemoryHistory, createRouter } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import type { Trabajador } from '../../servicios/trabajadores.api';
import SeccionDeAfiliacion from './SeccionDeAfiliacion.vue';

const persona = (datosIncompletos: boolean, tieneDpi = false) =>
  ({
    terceroId: 't1',
    datosIncompletos,
    tieneDpi,
    fechaDeNacimiento: null,
    afiliadoIgss: false,
  }) as unknown as Trabajador;

/** La ficha que ve quien tiene esos permisos (sin editar trabajadores). */
function pintar(permisos: string[], datosIncompletos = true, tieneDpi = false): Promise<string> {
  const pinia = createPinia();
  setActivePinia(pinia);
  vi.spyOn(usarSesion(), 'puede').mockImplementation((permiso) => permisos.includes(permiso));
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', component: () => h('p') }] });
  const trabajador = persona(datosIncompletos, tieneDpi);
  const app = createSSRApp({ render: () => h(SeccionDeAfiliacion, { trabajador, puedeEditar: false }) });
  return renderToString(app.use(pinia).use(router));
}

describe('anotar el DPI desde la ficha del trabajador', () => {
  it('lo ofrece a quien edita contactos aunque no edite trabajadores', async () => {
    const html = await pintar(['terceros.editar']);

    expect(html).toContain('Anotar su DPI');
    expect(html).not.toContain('Cambiar afiliación');
    expect(html).not.toContain('Completar datos');
  });

  it('no sale si no faltan datos ni a quien no edita contactos', async () => {
    expect(await pintar(['terceros.editar'], false)).not.toContain('Anotar su DPI');
    expect(await pintar([])).not.toContain('Anotar su DPI');
  });

  it('con el DPI ya anotado dice que falta la fecha de nacimiento y no vuelve a pedir el DPI', async () => {
    const html = await pintar(['terceros.editar'], true, true);

    expect(html).toContain('Falta su fecha de nacimiento.');
    expect(html).not.toContain('Anotar su DPI');
  });
});
