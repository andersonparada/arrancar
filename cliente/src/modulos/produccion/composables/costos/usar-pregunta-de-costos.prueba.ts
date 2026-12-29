import { createPinia, setActivePinia } from 'pinia';
import { createRenderer, defineComponent, h } from 'vue';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiSesion, type ResumenSesion } from '@/modulos/core/servicios/sesion.api';
import { apiCostos } from '../../servicios/costos.api';
import { usarPreguntaDeCostos } from './usar-pregunta-de-costos';

/** Un renderizador sin DOM: basta para que el composable se monte como en la pantalla. */
const { createApp } = createRenderer<{ id: number }, { id: number }>({
  patchProp: () => undefined,
  insert: () => undefined,
  remove: () => undefined,
  createElement: () => ({ id: 0 }),
  createText: () => ({ id: 0 }),
  createComment: () => ({ id: 0 }),
  setText: () => undefined,
  setElementText: () => undefined,
  parentNode: () => null,
  nextSibling: () => null,
});

async function montar(puede: boolean, preguntar = true) {
  const pinia = createPinia();
  setActivePinia(pinia);
  vi.spyOn(apiSesion, 'obtener').mockResolvedValue({
    permisos: puede ? ['produccion.costos.actualizar'] : [],
    empresa: { id: 'e1' },
    configuracion: {},
  } as unknown as ResumenSesion);
  await usarSesion(pinia).cargar();
  const pregunta = vi.spyOn(apiCostos, 'pregunta').mockResolvedValue({ preguntar });
  const contestar = vi.spyOn(apiCostos, 'contestar').mockResolvedValue(undefined);
  let usado!: ReturnType<typeof usarPreguntaDeCostos>;
  const Componente = defineComponent({
    setup() {
      usado = usarPreguntaDeCostos();
      return () => h('pregunta');
    },
  });
  createApp(Componente).use(pinia).mount({ id: 1 });
  await new Promise((resolver) => setTimeout(resolver, 0));
  return { usado, pregunta, contestar };
}

afterEach(() => vi.restoreAllMocks());

describe('la pregunta de sueldos y gas', () => {
  it('quien no puede contestarla ni la pide', async () => {
    const { usado, pregunta } = await montar(false);

    expect(usado.pendiente.value).toBe(false);
    expect(pregunta).not.toHaveBeenCalled();
  });

  it('al contestar deja de estar pendiente', async () => {
    const { usado, contestar } = await montar(true);
    expect(usado.pendiente.value).toBe(true);

    await usado.contestar(false);

    expect(contestar).toHaveBeenCalledWith(false);
    expect(usado.pendiente.value).toBe(false);
  });

  it('dejarla para después solo la recoge', async () => {
    const { usado, contestar } = await montar(true);

    usado.despues();

    expect(usado.pospuesta.value).toBe(true);
    expect(usado.pendiente.value).toBe(true);
    expect(contestar).not.toHaveBeenCalled();
    usado.retomar();
    expect(usado.pospuesta.value).toBe(false);
  });
});
