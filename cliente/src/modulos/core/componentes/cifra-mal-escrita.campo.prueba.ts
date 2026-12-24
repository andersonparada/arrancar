import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { h, nextTick, ref } from 'vue';
import CampoTexto from './CampoTexto.vue';
import { avisar, montarCampo, teclear } from './campo.soporte';
import { errorDeMonto } from '../utilidades/cifra-escrita';
import { primerNumeroMalEscrito } from '../utilidades/numeros-mal-escritos';

beforeAll(() => vi.stubGlobal('document', { activeElement: null }));
afterAll(() => vi.unstubAllGlobals());

describe('un campo de monto con revisión propia (NUM-2)', () => {
  it.each(['-500', '100.555'])('«%s» se explica bajo el campo y no deja enviar', async (escrito) => {
    const valor = ref('');
    const [campo] = montarCampo({
      render: () =>
        h(CampoTexto, {
          etiqueta: 'Debe',
          tipo: 'number',
          revisar: errorDeMonto,
          modelValue: valor.value,
          'onUpdate:modelValue': (nuevo: string | null | undefined) => (valor.value = nuevo ?? ''),
        }),
    });
    teclear(campo!, escrito);
    avisar(campo!, 'blur');
    await nextTick();
    expect([valor.value, campo!.value]).toEqual([escrito, escrito]);
    expect(primerNumeroMalEscrito()).toMatch(/^Revise «Debe»\. /);
    teclear(campo!, '100.55');
    await nextTick();
    expect(primerNumeroMalEscrito()).toBeNull();
  });
});
