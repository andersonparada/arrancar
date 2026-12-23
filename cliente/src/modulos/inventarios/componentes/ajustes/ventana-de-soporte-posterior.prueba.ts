import { describe, expect, it, vi } from 'vitest';
import { pintarVentana } from '@/modulos/core/componentes/ayuda.soporte';
import VentanaDeSoportePosterior from './VentanaDeSoportePosterior.vue';

const linea = {
  id: 'l1',
  cantidad: '-1.0000',
  unidadBaseNombre: 'Quintal',
  articuloNombre: 'Maíz',
  causa: 'robo_o_hurto',
  requiereFactura: true,
};

describe('VentanaDeSoportePosterior', () => {
  // La ventana abierta toca el `body` y escucha el teclado; aquí no hay navegador.
  vi.stubGlobal('document', { body: { style: {} }, activeElement: null, addEventListener: () => undefined });

  it('avisa antes de los botones que el soporte se podrá corregir con un motivo', async () => {
    const modelValue = { linea, numero: '', fecha: '', archivo: null };
    const html = await pintarVentana(VentanaDeSoportePosterior, { modelValue, errores: {}, enviando: false });

    const aviso = html.indexOf('podrá corregirlo con un motivo');
    expect(aviso).toBeGreaterThan(html.indexOf('type="file"'));
    expect(aviso).toBeLessThan(html.indexOf('<footer'));
    expect(html).toContain('no quita la marca');
  });
});
