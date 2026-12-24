import { beforeAll, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';
import CampoNumero from './CampoNumero.vue';
import CampoTexto from './CampoTexto.vue';
import { montarCampo, teclear } from './campo.soporte';

beforeAll(() => vi.stubGlobal('document', { activeElement: null }));

/** Un formulario de una sola casilla: guarda lo que el campo entrega, como lo haría la pantalla. */
function formulario<Valor>(Campo: unknown, inicial: Valor, guardar = (valor: unknown) => valor as Valor) {
  const valor = ref(inicial) as { value: Valor };
  const Padre = defineComponent({
    setup: () => () =>
      h(Campo as never, {
        etiqueta: 'Monto',
        tipo: 'number',
        modelValue: valor.value,
        'onUpdate:modelValue': (nuevo: unknown) => (valor.value = guardar(nuevo)),
      }),
  });
  const [campo] = montarCampo(Padre);
  return { valor, campo: campo! };
}

describe('CampoTexto con tipo="number" (2F1)', () => {
  it('entrega el TEXTO que declara el formulario, no un número', async () => {
    const { valor, campo } = formulario(CampoTexto, '');
    teclear(campo, '11013.66');
    await nextTick();
    expect(valor.value).toBe('11013.66');
    expect(campo.type).toBe('number');
    teclear(campo, '0');
    expect(valor.value).toBe('0');
    teclear(campo, '-5');
    expect(valor.value).toBe('-5');
    teclear(campo, '');
    expect(valor.value).toBe('');
  });

  it('no reescribe lo tecleado: «1.50» conserva su cero', async () => {
    const { valor, campo } = formulario(CampoTexto, '');
    teclear(campo, '1.50');
    await nextTick();
    expect([valor.value, campo.value]).toEqual(['1.50', '1.50']);
  });
});

describe('CampoNumero', () => {
  it('entrega el número que declara el formulario, y vacío como texto vacío', async () => {
    const { valor, campo } = formulario<number | string>(CampoNumero, '');
    teclear(campo, '1.50');
    await nextTick();
    expect([valor.value, campo.value]).toEqual([1.5, '1.50']);
    teclear(campo, '');
    expect(valor.value).toBe('');
  });

  it('no se come el «.0» si el formulario guarda texto: se puede llegar a 1.05', async () => {
    const { campo } = formulario<string>(CampoNumero, '', String);
    teclear(campo, '1.0');
    await nextTick();
    expect(campo.value).toBe('1.0');
  });

  it('muestra el valor que pone el formulario', async () => {
    const { valor, campo } = formulario<number | string>(CampoNumero, 7);
    expect(campo.value).toBe('7');
    valor.value = 9;
    await nextTick();
    expect(campo.value).toBe('9');
  });
});
