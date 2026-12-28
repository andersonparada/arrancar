import { describe, expect, it } from 'vitest';
import { nextTick, ref } from 'vue';
import { usarVentanaDeCobro } from './usar-ventana-de-cobro';

const abrir = () => {
  const venta = ref<object | null>(null);
  const yaGuardada = ref<object | null>(null);
  const sinConfirmar = ref(false);
  const abierta = usarVentanaDeCobro(venta, yaGuardada, sinConfirmar);
  abierta.value = true;
  return { venta, yaGuardada, sinConfirmar, abierta };
};

describe('ventana de cobro del mostrador', () => {
  it('se cierra al registrarse la venta', async () => {
    const { venta, abierta } = abrir();

    venta.value = { id: 'v1' };
    await nextTick();

    expect(abierta.value).toBe(false);
  });

  it('se cierra si la venta ya estaba guardada, para que su aviso no quede tapado', async () => {
    const { yaGuardada, abierta } = abrir();

    yaGuardada.value = { ventaId: 'v1' };
    await nextTick();

    expect(abierta.value).toBe(false);
  });

  it('se cierra si no se supo si quedó guardada, para que se lea «No cobre de nuevo»', async () => {
    const { sinConfirmar, abierta } = abrir();

    sinConfirmar.value = true;
    await nextTick();

    expect(abierta.value).toBe(false);
  });
});
