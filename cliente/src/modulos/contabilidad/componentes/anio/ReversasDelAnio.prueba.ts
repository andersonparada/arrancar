import { createPinia } from 'pinia';
import { describe, expect, it } from 'vitest';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import type { ReversaDelAnio } from '../../servicios/ejercicios.api';
import ReversasDelAnio from './ReversasDelAnio.vue';

const partida = (glosa: string | null): ReversaDelAnio =>
  ({ partidaId: 'p1', numero: 1, fecha: '2027-03-25', glosa, total: '1000.00' }) as ReversaDelAnio;

const pintar = (reversas: ReversaDelAnio[]) =>
  renderToString(createSSRApp({ render: () => h(ReversasDelAnio, { ejercicio: 2026, reversas }) }).use(createPinia()));

describe('lo del año reabierto que quedó anotado después', () => {
  it('habla de anulaciones y costos, contra los ajustes', async () => {
    const html = await pintar([partida('Costo de un activo fijo anulado')]);

    expect(html).toContain('Estas anulaciones y costos de 2026 se anotaron en un año posterior');
    expect(html).toContain('«Ajustes de ejercicios');
    expect(html).toContain('Costo de un activo fijo anulado');
  });

  it('sin glosa la llama partida', async () => {
    expect(await pintar([partida(null)])).toContain('· Partida');
  });
});
