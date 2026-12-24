import { beforeAll, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';
import CampoNumero from './CampoNumero.vue';
import CampoTexto from './CampoTexto.vue';
import { montarCampo, teclear } from './campo.soporte';
import { aCentavos } from '../utilidades/conversion-de-montos';

beforeAll(() => vi.stubGlobal('document', { activeElement: null }));

interface Opciones<Valor> {
  guardar?: (valor: unknown) => Valor;
  tipo?: string;
}

/** Un formulario de una sola casilla: guarda lo que el campo entrega, como lo haría la pantalla. */
function formulario<Valor>(Campo: unknown, inicial: Valor, opciones: Opciones<Valor> = {}) {
  const { guardar = (nuevo: unknown) => nuevo as Valor, tipo = 'number' } = opciones;
  const valor = ref(inicial) as { value: Valor };
  const Padre = defineComponent({
    setup: () => () =>
      h(Campo as never, {
        etiqueta: 'Monto',
        tipo,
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
    // Se dibuja como texto: el campo de número del navegador no deja escribir «1,000.00» y entrega vacío.
    expect(campo.type).toBe('text');
    teclear(campo, '0');
    expect(valor.value).toBe('0');
    teclear(campo, '-5');
    expect(valor.value).toBe('-5');
    teclear(campo, '');
    expect(valor.value).toBe('');
  });

  it.each([
    ['.5', '0.5'],
    ['-.5', '-0.5'],
    ['.75', '0.75'],
    ['1.50', '1.5'],
    ['1.500', '1.5'],
    ['10.00', '10'],
    ['100', '100'],
    ['1.05', '1.05'],
  ])('entrega «%s» como «%s» sin reescribir la casilla', async (tecleado, entregado) => {
    const { valor, campo } = formulario(CampoTexto, '');
    teclear(campo, tecleado);
    await nextTick();
    expect([valor.value, campo.value]).toEqual([entregado, tecleado]);
  });

  it('lo entregado pasa la validación de montos', async () => {
    const { valor, campo } = formulario<string>(CampoTexto, '');
    teclear(campo, '.5');
    expect(aCentavos(valor.value)).toBe(50);
    teclear(campo, '1.500');
    expect(aCentavos(valor.value)).toBe(150);
  });

  it('muestra el valor que pone el formulario, tal como viene', async () => {
    const { valor, campo } = formulario<string>(CampoTexto, '2.50');
    expect(campo.value).toBe('2.50');
    teclear(campo, '.5');
    valor.value = '';
    await nextTick();
    expect(campo.value).toBe('');
  });

  it('un campo que no es de número entrega lo tecleado tal cual', () => {
    const { valor, campo } = formulario(CampoTexto, '', { tipo: 'text' });
    teclear(campo, '.50');
    expect(valor.value).toBe('.50');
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
    const { campo } = formulario<string>(CampoNumero, '', { guardar: String });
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
