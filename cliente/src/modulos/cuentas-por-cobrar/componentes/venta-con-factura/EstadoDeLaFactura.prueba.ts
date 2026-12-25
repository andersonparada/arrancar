import { describe, expect, it } from 'vitest';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import EstadoDeLaFactura from './EstadoDeLaFactura.vue';

const pintar = (
  catalogo: boolean,
  bodega: boolean,
  registrada: { documento: string; avisos: string[] } | null = null,
) =>
  renderToString(
    createSSRApp({ render: () => h(EstadoDeLaFactura, { cargando: false, catalogo, bodega, registrada }) }),
  );

describe('EstadoDeLaFactura', () => {
  it('si no se leyó el catálogo ofrece reintentar, sin hablar de lo que falte configurar', async () => {
    const html = await pintar(true, true);

    expect(html).toContain('No se pudo abrir la venta con factura');
    expect(html).toContain('Reintentar');
    expect(html).not.toContain('bodega de la caja');
  });

  it('si falló la bodega lo dice y ofrece reintentar', async () => {
    const html = await pintar(false, true);

    expect(html).toContain('No se pudo leer la bodega de la caja');
    expect(html).toContain('Reintentar');
  });

  it('a quien no puede abrir la ficha le muestra la venta registrada y sus avisos', async () => {
    const html = await pintar(false, false, { documento: 'FACT A-12', avisos: ['Queda mercadería por descargar.'] });

    expect(html).toContain('FACT A-12');
    expect(html).toContain('Queda mercadería por descargar.');
  });

  it('sin fallos no muestra nada', async () => {
    expect(await pintar(false, false)).not.toContain('Reintentar');
  });
});
