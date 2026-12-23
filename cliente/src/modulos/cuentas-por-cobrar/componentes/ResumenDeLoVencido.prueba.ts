import { describe, expect, it, vi } from 'vitest';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';

vi.mock('@/modulos/core/utilidades/formato', () => ({
  formatearCantidadDeInventario: (valor: string, unidad: string) => `${valor} ${unidad}`,
  formatearFecha: (valor: string) => valor,
  formatearMonto: (valor: string) => `Q${valor}`,
}));

const { default: ResumenDeLoVencido } = await import('./ResumenDeLoVencido.vue');

const vista = {
  lotes: [{ producto: 'Queso', codigo: 'L-1', fechaDeVencimiento: '2026-12-21', cantidad: '2', unidad: 'lb' }],
  monto: '20.00',
  cliente: 'Cliente de mostrador',
  solicitante: 'Juan Pérez (jperez)',
  motivo: null,
  hayQuienAutorice: true,
};

describe('ResumenDeLoVencido', () => {
  it('dice quién lo pide junto al monto y al cliente', async () => {
    const html = await renderToString(createSSRApp({ render: () => h(ResumenDeLoVencido, { vista }) }));

    expect(html).toContain('Lo pide: Juan Pérez (jperez)');
    expect(html).toContain('Q20.00');
    expect(html).toContain('Cliente de mostrador');
  });
});
