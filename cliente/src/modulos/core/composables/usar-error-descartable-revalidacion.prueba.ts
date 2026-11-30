import { describe, expect, it } from 'vitest';
import { nextTick, ref } from 'vue';
import { usarErrorDescartable } from './usar-formulario';

/**
 * Error corregido, hallado probando Inventarios de punta a punta: en «Recibir mercadería» se deja la cantidad vacía (sale el mensaje
 * bajo el campo), se escribe `-5` (el mensaje se oculta al cambiar el valor) y se vuelve a pulsar Recibir. La validación
 * del cliente reemplaza `errores` con el mismo texto sin pasar por `{}`, el observador no se entera y el campo queda sin
 * mensaje mientras el aviso general dice «Revise los campos marcados».
 */
describe('usarErrorDescartable: volver a validar con el mismo error', () => {
  it('un valor nuevo que sigue mal vuelve a mostrar el mismo mensaje al reemplazar los errores', async () => {
    const errores = ref<Record<string, string>>({});
    const cantidad = ref('');
    const visible = usarErrorDescartable(
      () => errores.value.cantidad,
      () => cantidad.value,
    );
    errores.value = { cantidad: 'Escriba la cantidad recibida, mayor que cero.' };
    await nextTick();
    cantidad.value = '-5';
    await nextTick();
    expect(visible.value).toBeUndefined();

    errores.value = { cantidad: 'Escriba la cantidad recibida, mayor que cero.' };
    await nextTick();

    expect(visible.value).toBe('Escriba la cantidad recibida, mayor que cero.');
  });
});
