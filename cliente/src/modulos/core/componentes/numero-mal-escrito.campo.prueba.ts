import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';
import CampoNumero from './CampoNumero.vue';
import CampoTexto from './CampoTexto.vue';
import { avisar, montarCampo, teclear } from './campo.soporte';
import { ClienteHttp } from '../servicios/cliente-http';
import { primerNumeroMalEscrito } from '../utilidades/numeros-mal-escritos';

const pedir = vi.fn(async () => new Response(null, { status: 204 }));

beforeAll(() => {
  vi.stubGlobal('document', { activeElement: null });
  vi.stubGlobal('fetch', pedir);
});
afterAll(() => vi.unstubAllGlobals());

function montar(Campo: unknown, extra: Record<string, unknown>) {
  const valor = ref<unknown>('');
  const Padre = defineComponent({
    setup: () => () =>
      h(Campo as never, {
        ...extra,
        etiqueta: 'Monto recibido',
        modelValue: valor.value,
        'onUpdate:modelValue': (nuevo: unknown) => (valor.value = nuevo),
      }),
  });
  const [campo] = montarCampo(Padre);
  return { valor, campo: campo! };
}

describe('un número mal escrito (4C1)', () => {
  it.each([
    ['de dinero', { Campo: CampoTexto, extra: { modoDeEntrada: 'decimal' } }, '1000.00'],
    ['de número como texto', { Campo: CampoTexto, extra: { tipo: 'number' } }, '1000'],
    ['de número', { Campo: CampoNumero, extra: {} }, 1000],
  ])('el campo %s entrega «Q1,000.00» sin comas y deja lo tecleado', async (_nombre, { Campo, extra }, entregado) => {
    const { valor, campo } = montar(Campo, extra);
    teclear(campo, 'Q1,000.00');
    await nextTick();
    expect([valor.value, campo.value]).toEqual([entregado, 'Q1,000.00']);
  });

  it('se avisa al salir del campo, no a medio teclear, y no deja enviar', async () => {
    const api = new ClienteHttp();
    const { valor, campo } = montar(CampoTexto, { modoDeEntrada: 'decimal' });
    avisar(campo, 'focus');
    teclear(campo, '1,5');
    await nextTick();
    expect(primerNumeroMalEscrito()).toBeNull();
    avisar(campo, 'blur');
    await nextTick();
    expect(valor.value).toBe('1,5');
    expect(primerNumeroMalEscrito()).toMatch(/«Monto recibido».*1,000\.50 o 1000\.50/);
    await expect(api.crear('/cobros', {})).rejects.toMatchObject({ codigo: 'numero_mal_escrito' });
    expect(pedir).not.toHaveBeenCalled();
    await api.obtener('/cobros');
    teclear(campo, '1,500');
    await nextTick();
    await api.crear('/cobros', {});
    expect(pedir).toHaveBeenCalledTimes(2);
  });
});
