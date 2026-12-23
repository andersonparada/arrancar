import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { nextTick, ref } from 'vue';
import { usarFormularioDeCobro } from './usar-formulario-de-cobro';

describe('el motivo de un pedido al reabrir la ventana de cobro', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('vuelve a quedar en «Pedido que se entrega después»', async () => {
    const abierta = ref(false);
    const formulario = usarFormularioDeCobro({
      abierta: () => abierta.value,
      total: () => 10000,
      medios: () => [],
      motivoPedido: () => true,
      esPedido: ref(true),
      condicionInicial: () => 'contado',
      problemaSinPedido: () => null,
    });
    const alternar = async (valor: boolean) => {
      abierta.value = valor;
      await nextTick();
    };

    await alternar(true);
    expect(formulario.motivo.value).toBe('pedido_sin_entrega');
    await alternar(false);
    await alternar(true);

    expect(formulario.motivo.value).toBe('pedido_sin_entrega');
  });
});
