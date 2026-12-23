import { beforeEach, describe, expect, it, vi } from 'vitest';
import { pintarVentana } from '@/modulos/core/componentes/ayuda.soporte';
import { edicionDeDescarte } from '../../composables/recepciones/edicion-de-descarte';
import { lineaDePrueba } from '../../composables/recepciones/linea-de-prueba.soporte';
import type { PreguntaDeCausa } from '../../servicios/recepciones.api';
import VentanaDeDescarte from './VentanaDeDescarte.vue';

const pintar = (preguntaDeCausa: PreguntaDeCausa, propuesta = 'saldos_iniciales') =>
  pintarVentana(VentanaDeDescarte, {
    linea: lineaDePrueba({ preguntaDeCausa }),
    modelValue: edicionDeDescarte(preguntaDeCausa, propuesta),
    resumen: 'Qué va a pasar',
    enviando: false,
    errores: {},
  });

const marcados = (html: string) => html.match(/<input[^>]*\schecked[^>]*>/g) ?? [];

describe('VentanaDeDescarte', () => {
  // La ventana abierta toca `document` al montarse.
  beforeEach(
    () =>
      void vi.stubGlobal('document', { body: { style: {} }, activeElement: null, addEventListener: () => undefined }),
  );

  it('en una compra anterior pide la causa, con la de la clave ya elegida', async () => {
    const html = await pintar('obligatoria', 'gasto');
    expect(marcados(html)).toHaveLength(1);
    expect(marcados(html)[0]).toContain('value="gasto"');
    expect(marcados(await pintar('obligatoria', 'ninguna'))).toHaveLength(0);
  });

  it('en una posterior la casilla viene sin marcar y, fuera de plazo, va tras el enlace', async () => {
    const dentro = await pintar('opcional');
    expect(dentro).toContain('type="checkbox"');
    expect(marcados(dentro)).toHaveLength(0);
    const fuera = await pintar('opcional_fuera_de_plazo');
    expect(fuera).toContain('¿Ya estaba en el saldo inicial?');
    expect(fuera).not.toContain('type="checkbox"');
  });

  it('si no se ofrece no pregunta nada del saldo inicial', async () => {
    const html = await pintar('no_se_ofrece');
    expect(html).not.toContain('type="checkbox"');
    expect(html).not.toContain('type="radio"');
  });
});
