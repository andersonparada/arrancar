import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { h, nextTick, ref } from 'vue';
import { avisar, montarCampo, teclear } from '@/modulos/core/componentes/campo.soporte';
import { primerNumeroMalEscrito } from '@/modulos/core/utilidades/numeros-mal-escritos';
import { edicionDeArqueo } from '../composables/arqueos/edicion-de-arqueo';
import CamposDelArqueo from './CamposDelArqueo.vue';

beforeAll(() => vi.stubGlobal('document', { activeElement: null }));
afterAll(() => vi.unstubAllGlobals());

describe('cheques y valores por cambiar del arqueo (NUM-2)', () => {
  it.each(['-50', '100.005'])('«%s» se explica bajo el campo y no deja enviar', async (escrito) => {
    const edicion = ref(edicionDeArqueo());
    const [valores] = montarCampo({
      render: () => h(CamposDelArqueo, { modelValue: edicion.value, tipo: 'cuadra', errores: {} }),
    });
    teclear(valores!, escrito);
    avisar(valores!, 'blur');
    await nextTick();
    expect(primerNumeroMalEscrito()).toMatch(/^Revise «Cheques y valores por cambiar»\. /);
    teclear(valores!, '1,000.00');
    await nextTick();
    expect(primerNumeroMalEscrito()).toBeNull();
    expect(edicion.value.valoresPorCambiar).toBe(1000);
  });
});
