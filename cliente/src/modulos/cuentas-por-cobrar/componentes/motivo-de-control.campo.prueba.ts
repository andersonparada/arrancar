import { afterEach, describe, expect, it } from 'vitest';
import { h, nextTick, ref } from 'vue';
import { desmontarCampos, montarCampo, type CampoFalso } from '@/modulos/core/componentes/campo.soporte';
import type { MotivoDeControl as Motivo } from '../servicios/ventas.api';
import MotivoDeControl from './ventas/MotivoDeControl.vue';

afterEach(desmontarCampos);

function montar(esPedido: boolean) {
  const motivo = ref<Motivo | null>(null);
  const nodos: CampoFalso[] = [];
  const render = () =>
    h(MotivoDeControl, {
      esPedido,
      motivo: motivo.value,
      texto: '',
      'onUpdate:motivo': (valor: Motivo | null) => (motivo.value = valor),
    });
  montarCampo({ render }, [], nodos);
  return { motivo, botones: nodos.filter((nodo) => nodo.etiqueta === 'button') };
}

describe('el motivo de control', () => {
  it('muestra las opciones a la vista, sin ninguna marcada, y se elige con un toque', async () => {
    const { motivo, botones } = montar(false);

    expect(botones).toHaveLength(3);
    expect(motivo.value).toBeNull();

    for (const oyente of botones[1]!.oyentes.click ?? []) oyente({});
    await nextTick();

    expect(motivo.value).toBe('pendiente_de_fel');
  });

  it('de un pedido ofrece además entregar después', () => {
    expect(montar(true).botones).toHaveLength(4);
  });
});
