import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { createMemoryHistory, createRouter } from 'vue-router';
import { almacenEnMemoria, resumenDePrueba } from '@/modulos/core/composables/guia-de-inicio.soporte';

const obtenerSesion = vi.hoisted(() => vi.fn());
vi.mock('@/modulos/core/servicios/sesion.api', () => ({ apiSesion: { obtener: obtenerSesion } }));

const { default: EnlaceALaVenta } = await import('./EnlaceALaVenta.vue');
const { usarSesion } = await import('@/modulos/core/almacenes/sesion');

async function pintar(permisos: string[]): Promise<string> {
  const pinia = createPinia();
  setActivePinia(pinia);
  obtenerSesion.mockResolvedValue(resumenDePrueba({ permisos }));
  await usarSesion().cargar();
  const vacio = { render: () => null };
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: vacio },
      { path: '/ventas/:ventaId', name: 'cuentas-por-cobrar.venta', component: vacio },
    ],
  });
  const app = createSSRApp({ render: () => h(EnlaceALaVenta, { ventaId: 'v1' }) });
  return renderToString(app.use(pinia).use(router));
}

describe('EnlaceALaVenta', () => {
  beforeEach(() => void vi.stubGlobal('localStorage', almacenEnMemoria()));

  it('lleva a la ficha de la venta del pedido', async () => {
    const html = await pintar(['cuentas-por-cobrar.ventas.ver']);

    expect(html).toContain('href="/ventas/v1"');
    expect(html).toContain('Ver la venta');
  });

  it('no se ve sin permiso de ver ventas', async () => {
    expect(await pintar(['cuentas-por-cobrar.ventas.crear'])).not.toContain('href=');
  });
});
