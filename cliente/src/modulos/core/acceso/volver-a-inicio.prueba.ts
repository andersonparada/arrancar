import { describe, expect, it } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import { RUTA_DE_CONTRASENA, resolverAcceso } from './reglas-de-acceso';
import { volverAInicio } from './volver-a-inicio';

const pantalla = { render: () => null };

async function enInicio() {
  const sesion = {
    autenticado: true,
    esSuperacceso: false,
    debeCambiarContrasena: false,
    empresa: {},
    puede: () => true,
    moduloActivo: () => true,
  };
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'inicio', component: pantalla },
      { path: '/cambiar', name: RUTA_DE_CONTRASENA, component: pantalla, meta: { requiereEmpresa: false } },
    ],
  });
  router.beforeEach((destino) => resolverAcceso(destino, sesion));
  await router.push({ name: 'inicio' });
  return { sesion, router };
}

describe('volver a Inicio tras cambiar de empresa', () => {
  it('estando en Inicio, pide la contraseña si la empresa nueva la exige', async () => {
    const { sesion, router } = await enInicio();
    sesion.debeCambiarContrasena = true;

    await volverAInicio(router);

    expect(router.currentRoute.value.name).toBe(RUTA_DE_CONTRASENA);
  });

  it('sin nada pendiente, se queda en Inicio', async () => {
    const { router } = await enInicio();

    await volverAInicio(router);

    expect(router.currentRoute.value.name).toBe('inicio');
  });
});
