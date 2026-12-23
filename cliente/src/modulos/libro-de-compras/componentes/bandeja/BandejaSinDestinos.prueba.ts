import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createSSRApp, h, type Component } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { createMemoryHistory, createRouter } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { almacenEnMemoria, resumenDePrueba } from '@/modulos/core/composables/guia-de-inicio.soporte';
import { vPermiso } from '@/modulos/core/directivas/permiso';
import { apiSesion } from '@/modulos/core/servicios/sesion.api';
import BandejaDeLaSat from '../../paginas/BandejaDeLaSat.vue';
import { filaDte } from '../../composables/bandeja/bandeja.soporte';
import LineaDeConciliacion from './LineaDeConciliacion.vue';
import TarjetaDeDteRecibido from './TarjetaDeDteRecibido.vue';

const RUTAS = ['dte-recibidos', 'documentos', 'documentos.nuevo', 'documentos.ficha'];

async function pintar(modulosActivos: string[], componente: Component, props: object = {}): Promise<string> {
  const pinia = createPinia();
  setActivePinia(pinia);
  vi.spyOn(apiSesion, 'obtener').mockResolvedValue(resumenDePrueba({ modulosActivos }));
  await usarSesion().cargar();
  const router = createRouter({
    history: createMemoryHistory(),
    routes: RUTAS.map((nombre) => ({
      path: `/${nombre}`,
      name: `libro-de-compras.${nombre}`,
      component: { render: () => null },
    })),
  });
  const app = createSSRApp({ render: () => h(componente, props) });
  return renderToString(app.directive('permiso', vPermiso).use(pinia).use(router));
}

const SIN_DESTINO = ['libro-de-compras', 'libro-de-ventas'];
const CON_DESTINO = [...SIN_DESTINO, 'cuentas-por-pagar'];

const tarjeta = { fila: filaDte(), conceptos: new Map(), marcable: true, marcada: false };
const linea = {
  clave: 'enLaSatYNoEnArrancar',
  item: {
    dteId: 'd1',
    documentoId: null,
    estadoEnLaBandeja: 'pendiente',
    serie: 'A',
    numero: '1',
    tipoDte: 'FACT',
    nombreEmisor: 'Agroservicio',
    nitEmisor: '1234567',
    fechaEmision: '2026-03-01',
    total: '112.00',
    iva: '12.00',
    moneda: 'GTQ',
    monedaDelIva: 'GTQ',
    diferencias: [],
  },
};

describe('«DTE de la SAT» sin a dónde registrar', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', almacenEnMemoria());
    // Sin navegador: las ventanas cerradas y los selectores tocan el documento y la ventana al crearse.
    const oyentes = { addEventListener: () => undefined, removeEventListener: () => undefined };
    vi.stubGlobal('document', { ...oyentes, body: { style: {} }, activeElement: null });
    vi.stubGlobal('window', oyentes);
  });

  it('la pantalla se ve con el aviso, sus pestañas y la conciliación, sin cargar ni registrar', async () => {
    const html = await pintar(SIN_DESTINO, BandejaDeLaSat);

    expect(html).toContain('Para registrar facturas hace falta');
    for (const pestana of ['Pendientes', 'Registrados', 'Descartados', 'Bloqueados', 'Conciliación']) {
      expect(html).toContain(pestana);
    }
    expect(html).not.toContain('Cargar el archivo de la SAT');
    expect(html).not.toContain('Registrar una factura a mano');
    expect(html).not.toContain('confírmelas');
  });

  it('con destino ofrece cargar y registrar', async () => {
    const html = await pintar(CON_DESTINO, BandejaDeLaSat);

    expect(html).toContain('Cargar el archivo de la SAT');
    expect(html).toContain('Registrar una factura a mano');
    expect(html).not.toContain('Para registrar facturas hace falta');
  });

  it('la tarjeta deja descartar, pero no abrir en el formulario ni dice qué falta', async () => {
    const sin = await pintar(SIN_DESTINO, TarjetaDeDteRecibido, tarjeta);
    const con = await pintar(CON_DESTINO, TarjetaDeDteRecibido, tarjeta);

    expect(sin).toContain('Descartar');
    expect(sin).not.toContain('Abrir en el formulario');
    expect(sin).not.toContain('Sin elegir');
    expect(con).toContain('Abrir en el formulario');
  });

  it('la conciliación deja descartar, pero no registrar', async () => {
    const sin = await pintar(SIN_DESTINO, LineaDeConciliacion, linea);
    const con = await pintar(CON_DESTINO, LineaDeConciliacion, linea);

    expect(sin).toContain('Descartar');
    expect(sin).not.toContain('Registrar');
    expect(con).toContain('Registrar');
  });

  it('la de antes de la fecha de inicio tampoco ofrece «Registrar aquí»', async () => {
    const props = { ...linea, clave: 'anterioresALaFechaDeInicio' };

    expect(await pintar(SIN_DESTINO, LineaDeConciliacion, props)).not.toContain('Registrar aquí');
    expect(await pintar(CON_DESTINO, LineaDeConciliacion, props)).toContain('Registrar aquí');
  });
});
