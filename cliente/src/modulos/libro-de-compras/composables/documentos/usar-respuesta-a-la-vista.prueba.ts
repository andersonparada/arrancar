import { effectScope, nextTick, ref } from 'vue';
import { describe, expect, it, vi } from 'vitest';
import { usarRespuestaALaVista } from './usar-respuesta-a-la-vista';

function montar() {
  const problema = ref<string | null>(null);
  const revision = ref<object | null>(null);
  const scrollIntoView = vi.fn();
  effectScope().run(() => usarRespuestaALaVista(ref({ scrollIntoView }), () => [problema.value, revision.value]));
  return { problema, revision, scrollIntoView };
}

describe('lo que respondió el servidor, a la vista', () => {
  it('se desplaza cuando llega un problema o una revisión', async () => {
    const { problema, revision, scrollIntoView } = montar();

    problema.value = 'La factura no es por el mismo total que el recibo.';
    await nextTick();
    expect(scrollIntoView).toHaveBeenCalledExactlyOnceWith({ block: 'nearest' });

    problema.value = null;
    revision.value = {};
    await nextTick();
    expect(scrollIntoView).toHaveBeenCalledTimes(2);
  });

  it.each(['problema', 'revision'] as const)('no se desplaza al limpiarse %s por corregir un dato', async (cual) => {
    const pantalla = montar();
    pantalla.problema.value = cual === 'problema' ? 'Falta la serie.' : null;
    pantalla.revision.value = cual === 'revision' ? {} : null;
    await nextTick();
    pantalla.scrollIntoView.mockClear();

    pantalla.problema.value = null;
    pantalla.revision.value = null;
    await nextTick();

    expect(pantalla.scrollIntoView).not.toHaveBeenCalled();
  });
});
