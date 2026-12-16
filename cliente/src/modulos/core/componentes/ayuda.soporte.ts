import { createPinia } from 'pinia';
import { createSSRApp, type Component } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { createMemoryHistory, createRouter } from 'vue-router';

/** Pinta un componente como lo haría el servidor (sin navegador), con router y pinia, y devuelve su HTML. */
export async function pintar(componente: Component, props: Record<string, unknown> = {}): Promise<string> {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:resto(.*)*', component: { render: () => null } }],
  });
  await router.push('/');
  await router.isReady();
  const app = createSSRApp(componente, props).use(router).use(createPinia());
  return renderToString(app);
}

/** Como `pintar`, pero devuelve lo que el componente teletransporta al `body` (las ventanas). */
export async function pintarVentana(componente: Component, props: Record<string, unknown> = {}): Promise<string> {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:resto(.*)*', component: { render: () => null } }],
  });
  await router.push('/');
  await router.isReady();
  const contexto: { teleports?: Record<string, string> } = {};
  await renderToString(createSSRApp(componente, props).use(router).use(createPinia()), contexto);
  return contexto.teleports?.body ?? '';
}
