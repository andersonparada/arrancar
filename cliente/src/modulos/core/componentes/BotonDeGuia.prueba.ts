import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { almacenEnMemoria, resumenDePrueba } from '../composables/guia-de-inicio.soporte';
import type { ResumenSesion } from '../servicios/sesion.api';

const obtenerSesion = vi.hoisted(() => vi.fn());
vi.mock('../servicios/sesion.api', () => ({ apiSesion: { obtener: obtenerSesion } }));
vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn() }) }));

const { default: BotonDeGuia } = await import('./BotonDeGuia.vue');
const { usarSesion } = await import('../almacenes/sesion');

async function pintar(resumen: ResumenSesion): Promise<string> {
  const pinia = createPinia();
  setActivePinia(pinia);
  obtenerSesion.mockResolvedValue(resumen);
  await usarSesion().cargar();
  return renderToString(createSSRApp({ render: () => h(BotonDeGuia) }).use(pinia));
}

describe('BotonDeGuia', () => {
  beforeEach(() => void vi.stubGlobal('localStorage', almacenEnMemoria()));

  it('se ve con la guía encendida y pasos posibles', async () => {
    expect(await pintar(resumenDePrueba())).toContain('Guía de inicio');
  });

  it('no se ve con mostrar_primeros_pasos en falso', async () => {
    const html = await pintar(resumenDePrueba({ configuracion: { 'core.ayuda.mostrar_primeros_pasos': false } }));
    expect(html).not.toContain('Guía de inicio');
  });

  it('no se ve si no hay pasos posibles', async () => {
    expect(await pintar(resumenDePrueba({ permisos: [] }))).not.toContain('Guía de inicio');
  });

  it('con solo empresas.localidades.ver no se ve; con Roles más Localidades sí', async () => {
    expect(await pintar(resumenDePrueba({ permisos: ['empresas.localidades.ver'] }))).not.toContain('Guía de inicio');
    const permisos = ['empresas.localidades.ver', 'roles.ver', 'roles.crear'];
    expect(await pintar(resumenDePrueba({ permisos }))).toContain('Guía de inicio');
  });
});
