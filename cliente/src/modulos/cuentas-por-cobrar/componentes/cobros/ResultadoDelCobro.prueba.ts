import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { createMemoryHistory, createRouter } from 'vue-router';
import { almacenEnMemoria } from '@/modulos/core/composables/guia-de-inicio.soporte';
import type { CobroConDetalle } from '../../servicios/tipos-de-cobros';
import ResultadoDelCobro from './ResultadoDelCobro.vue';

const cobro = {
  id: 'r1',
  numero: 1,
  anioDeNumero: 2026,
  numeroImpreso: null,
  forma: 'deposito',
  medio: 'transferencia',
  fecha: '2026-12-01',
  monto: '10.00',
  aplicado: '10.00',
  retenido: '0.00',
  devuelto: '0.00',
  saldoAFavor: '0.00',
  anticipo: null,
  rechazo: null,
  estado: 'vigente',
  clienteNombre: 'Ana',
  aplicaciones: [],
  retenciones: [],
  avisos: [],
} as unknown as CobroConDetalle;

async function pintar(): Promise<string> {
  const pinia = createPinia();
  setActivePinia(pinia);
  const vacio = { render: () => null };
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: vacio },
      { path: '/cobros/:id', name: 'cuentas-por-cobrar.cobros.ficha', component: vacio },
      { path: '/cobros/:id/recibo', name: 'cuentas-por-cobrar.cobros.recibo', component: vacio },
    ],
  });
  const app = createSSRApp({ render: () => h(ResultadoDelCobro, { cobro }) });
  return renderToString(app.use(pinia).use(router));
}

describe('lo que se ve al registrar un cobro', () => {
  beforeEach(() => void vi.stubGlobal('localStorage', almacenEnMemoria()));

  it('solo «Imprimir el recibo» lleva la marca de recién emitido: sin ella saldría «Reimpresión»', async () => {
    const html = await pintar();

    expect(html).toContain('href="/cobros/r1/recibo?emision=1"');
    expect(html).toContain('href="/cobros/r1"');
  });
});
