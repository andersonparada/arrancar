import { createRenderer, defineComponent, h } from 'vue';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ obtener: vi.fn(), actualizar: vi.fn(), crear: vi.fn() }));
vi.mock('../../servicios/productos.api', () => ({ apiProductos: api }));

import { usarFormularioDeProducto } from './usar-formulario-de-producto';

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

function montar(productoId: string) {
  let usado!: ReturnType<typeof usarFormularioDeProducto>;
  const Componente = defineComponent({
    setup() {
      usado = usarFormularioDeProducto(productoId);
      return () => h('formulario');
    },
  });
  createApp(Componente).use(createPinia()).mount({ id: 1 });
  return usado;
}

const esperar = () => new Promise((resolver) => setTimeout(resolver, 0));

describe('usarFormularioDeProducto cuando falla la carga', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
  });

  it('marca el fallo y no guarda un formulario vacío encima del producto real', async () => {
    api.obtener.mockRejectedValue(new Error('Sin conexión'));
    const formulario = montar('p1');
    await esperar();
    expect(formulario.fallo.value).toBe(true);
    expect(await formulario.guardar()).toBeNull();
    expect(api.actualizar).not.toHaveBeenCalled();
  });

  it('al reintentar con éxito deja de marcar el fallo', async () => {
    api.obtener.mockRejectedValueOnce(new Error('Sin conexión'));
    const formulario = montar('p1');
    await esperar();
    api.obtener.mockResolvedValue({ id: 'p1', nombre: 'Combo', tipo: 'combo', componentes: [] });
    await formulario.cargar();
    expect(formulario.fallo.value).toBe(false);
  });
});
