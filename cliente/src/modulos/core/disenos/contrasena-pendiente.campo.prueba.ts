/* eslint-disable vue/one-component-per-file -- la prueba arma una aplicación y un mostrador mínimos */
import { createPinia, setActivePinia } from 'pinia';
import { createRenderer, defineComponent, h } from 'vue';
import { createMemoryHistory, createRouter, RouterView } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { usarBloqueoDelMostrador } from '@/modulos/cuentas-por-cobrar/composables/usar-bloqueo-del-mostrador';
import { RUTA_DE_CONTRASENA } from '../acceso/reglas-de-acceso';
import { usarSesion } from '../almacenes/sesion';
import { apiAvisosDeLaCuenta } from '../servicios/avisos-de-la-cuenta.api';
import { apiSesion, type ResumenSesion } from '../servicios/sesion.api';
import DisenoPrincipal from './DisenoPrincipal.vue';

/** Un renderizador sin DOM: basta para montar y desmontar las páginas como en la app. */
const { createApp } = createRenderer<object, object>({
  patchProp: () => undefined,
  insert: () => undefined,
  remove: () => undefined,
  createElement: () => ({}),
  createText: () => ({}),
  createComment: () => ({}),
  setText: () => undefined,
  setElementText: () => undefined,
  parentNode: () => null,
  nextSibling: () => null,
  querySelector: () => ({}),
});

const CLAVE_DE_BLOQUEO = 'arrancar.mostrador.bloqueado';
const empresa = { id: 'e1', nombre: 'Una', cuentaId: 'c', cuentaNombre: 'C' };
const resumenDe = (id: string, debeCambiarContrasena: boolean): ResumenSesion =>
  ({
    usuario: { id, usuario: id, nombre: id, esSuperacceso: false, debeCambiarContrasena },
    empresa,
    roles: [],
    modulosActivos: [],
    permisos: [],
    configuracion: {},
    empresasDisponibles: [empresa],
  }) as ResumenSesion;

const marcas = new Map<string, string>();

beforeEach(() => {
  marcas.clear();
  vi.stubGlobal('localStorage', {
    getItem: (clave: string) => marcas.get(clave) ?? null,
    setItem: (clave: string, valor: string) => void marcas.set(clave, valor),
    removeItem: (clave: string) => void marcas.delete(clave),
  });
  vi.stubGlobal('window', { addEventListener: () => undefined, removeEventListener: () => undefined });
  const sinHacerNada = () => undefined;
  vi.stubGlobal('document', {
    querySelector: () => null,
    body: { style: {} },
    addEventListener: sinHacerNada,
    removeEventListener: sinHacerNada,
  });
  vi.spyOn(apiAvisosDeLaCuenta, 'listar').mockResolvedValue({ avisos: [], personas: null });
  // Lo que pide el cliente aparte con el que se entra desde la pantalla de bloqueo.
  vi.stubGlobal('fetch', () =>
    Promise.resolve(new Response('{}', { headers: { 'content-type': 'application/json' } })),
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** El diseño de verdad con un mostrador que usa el bloqueo de verdad. */
async function enElMostrador() {
  const pinia = createPinia();
  setActivePinia(pinia);
  const obtener = vi.spyOn(apiSesion, 'obtener').mockResolvedValue(resumenDe('ana', false));
  await usarSesion().cargar();

  let mostrador!: ReturnType<typeof usarBloqueoDelMostrador>;
  const Mostrador = defineComponent({
    setup() {
      mostrador = usarBloqueoDelMostrador({ pausado: () => false, alCambiarDeUsuario: () => undefined });
      return () => h('div');
    },
  });
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: DisenoPrincipal, children: [{ path: 'mostrador', component: Mostrador }] },
      { path: '/cambiar', name: RUTA_DE_CONTRASENA, component: { render: () => null } },
    ],
  });
  await router.push('/mostrador');
  const aplicacion = createApp({ render: () => h(RouterView) });
  aplicacion.config.warnHandler = () => undefined;
  aplicacion.use(pinia).use(router).mount({});
  return { mostrador, router, obtener };
}

describe('la contraseña pendiente de quien entra al mostrador bloqueado', () => {
  it('lleva a cambiarla y no deja la pantalla en blanco ni la marca del bloqueo', async () => {
    const { mostrador, router, obtener } = await enElMostrador();
    mostrador.bloquear();
    await vi.waitFor(() => expect(marcas.get(CLAVE_DE_BLOQUEO)).toBe('ana'));
    obtener.mockResolvedValue(resumenDe('beto', true));

    await mostrador.entrar('beto', 'temporal');

    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe(RUTA_DE_CONTRASENA));
    expect(marcas.has(CLAVE_DE_BLOQUEO)).toBe(false);
  });

  it('sin nada pendiente, se queda en el mostrador desbloqueado', async () => {
    const { mostrador, router, obtener } = await enElMostrador();
    mostrador.bloquear();
    obtener.mockResolvedValue(resumenDe('beto', false));

    await mostrador.entrar('beto', 'la-suya');

    expect(mostrador.bloqueado.value).toBe(false);
    expect(router.currentRoute.value.path).toBe('/mostrador');
  });
});
