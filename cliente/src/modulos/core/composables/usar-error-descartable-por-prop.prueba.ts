/* eslint-disable vue/one-component-per-file -- la prueba arma un padre y un hijo mínimos */
import { createRenderer, defineComponent, h, nextTick, ref, type ComputedRef } from 'vue';
import { describe, expect, it } from 'vitest';
import { crearErrores, usarErrorDescartable } from './usar-formulario';

/** Un renderizador sin DOM: basta para que las props pasen del padre al hijo como en la app. */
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

/** Error hallado en la QA de Inventarios: con el mismo texto la prop del campo no cambia y el mensaje no reaparecía. */
describe('usarErrorDescartable pasando por una prop de componente', () => {
  it('muestra otra vez el mismo mensaje al volver a validar con otro valor', async () => {
    const errores = crearErrores();
    const cantidad = ref('');
    let visible!: ComputedRef<string | undefined>;
    const Campo = defineComponent({
      props: { error: { type: String, default: undefined } },
      setup(props) {
        visible = usarErrorDescartable(
          () => props.error,
          () => cantidad.value,
        );
        return () => h('campo');
      },
    });
    const Padre = defineComponent({ setup: () => () => h(Campo, { error: errores.value.cantidad }) });
    createApp(Padre).mount({ id: 1 });

    errores.value = { cantidad: 'Escriba la cantidad.' };
    await nextTick();
    expect(visible.value).toBe('Escriba la cantidad.');
    cantidad.value = '-5';
    await nextTick();
    expect(visible.value).toBeUndefined();

    errores.value = { cantidad: 'Escriba la cantidad.' };
    await nextTick();
    expect(visible.value).toBe('Escriba la cantidad.');
  });
});
