import { createPinia } from 'pinia';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { describe, expect, it, vi } from 'vitest';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiSesion } from '@/modulos/core/servicios/sesion.api';
import { ayudaContableDeLaVenta } from '../../composables/salidas/textos-de-salidas';
import { ayudaDeComprasSinFactura } from '../../composables/salidas/usar-lineas-del-libro';
import FacturasDeLaCompra from './FacturasDeLaCompra.vue';

async function fichaSinFactura(modulosActivos: string[]): Promise<string> {
  const app = createSSRApp({ render: () => h(FacturasDeLaCompra, { lineas: [], cerrado: false }) });
  const pinia = createPinia();
  app.use(pinia);
  app.directive('permiso', {});
  vi.spyOn(apiSesion, 'obtener').mockResolvedValue({ modulosActivos, permisos: [], configuracion: {} } as never);
  await usarSesion(pinia).cargar();
  return (await renderToString(app)).replace(/\s+/g, ' ');
}

describe('la compra de ganado sin factura', () => {
  it('remite al contador para la factura especial y ya no habla del costo en el libro', async () => {
    const html = await fichaSinFactura(['ganaderia', 'libro-de-compras', 'contabilidad']);

    expect(html).toContain('Pídala al vendedor y líguela aquí');
    expect(html).toContain('pregunte a su contador si procede una factura especial');
    expect(html).toContain('no la lleva a la contabilidad');
    expect(html).not.toContain('salga del libro');
  });

  it('con las facturas y la contabilidad apagadas no las ofrece', async () => {
    const html = await fichaSinFactura(['ganaderia']);

    expect(html).not.toContain('líguela aquí');
    expect(html).not.toContain('Ligar una factura');
    expect(html).not.toContain('contabilidad');
  });

  it('nombra el gasto y las ventas solo si se pueden usar', () => {
    expect(ayudaDeComprasSinFactura(true)).toContain('«Un gasto» del dinero guardado');
    expect(ayudaDeComprasSinFactura(false)).not.toContain('gasto»');
    expect(ayudaContableDeLaVenta(false)).not.toContain('Ventas y cobros');
  });
});
