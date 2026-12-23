import { describe, expect, it } from 'vitest';
import { createSSRApp, h, type Component } from 'vue';
import { renderToString } from 'vue/server-renderer';
import * as edicion from '../../composables/dia/edicion-del-dia';
import { CORTE, LIMPIA, pantallaDePrueba } from '../../composables/dia/pantalla-de-prueba.soporte';
import { porId } from '../../composables/dia/reglas-del-dia';
import AsistenciaDelDia from './AsistenciaDelDia.vue';
import TarjetaDeLabor from './TarjetaDeLabor.vue';

const formas = porId([CORTE, LIMPIA]);
const pintar = (componente: Component, datos: Record<string, unknown>) =>
  renderToString(createSSRApp({ render: () => h(componente, datos) }));
const propuesta = () => edicion.diaPropuesto(pantallaDePrueba());

describe('las piezas de «El día de la cuadrilla»', () => {
  it('muestra quién vino con palabras de campo', async () => {
    const dia = propuesta();
    edicion.alternarMedioDiaParaTodos(dia);
    const html = await pintar(AsistenciaDelDia, { modelValue: dia, formas });
    expect(html).toContain('¿Quién vino?');
    expect(html).toContain('¿Por qué fue medio día?');
    expect(html).toContain('ya tiene el día anotado');
    expect(html).not.toMatch(/novedad|borrador|siembra/i);
  });

  it('la labor abierta muestra la suma, una casilla por persona y ningún precio', async () => {
    const dia = propuesta();
    const html = await pintar(TarjetaDeLabor, { tarjeta: dia.tarjetas[0], dia, formas, abierta: true });
    expect(html).toContain('Corte · por caja');
    expect(html).toContain('falta cuántas cajas');
    expect(html).toContain('aria-label="caja de ana"');
    expect(html).toContain('Total del grupo');
    expect(html).not.toMatch(/Q\s?\d/);
  });
});
