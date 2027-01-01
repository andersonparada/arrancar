import { createPinia, setActivePinia } from 'pinia';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, provide, ref, type Component } from 'vue';
import { createMemoryHistory, createRouter, routeLocationKey, routerKey } from 'vue-router';
import ResumenDeCuadre from '@/modulos/contabilidad/componentes/ResumenDeCuadre.vue';
import { lineaQueCuadra, lineaVacia, totalesDe } from '@/modulos/contabilidad/composables/edicion-de-partida';
import CarritoDeVenta from '@/modulos/cuentas-por-cobrar/componentes/CarritoDeVenta.vue';
import PagosDeLaVenta from '@/modulos/cuentas-por-cobrar/componentes/ventas/PagosDeLaVenta.vue';
import { pagoVacio, vueltoTotal } from '@/modulos/cuentas-por-cobrar/composables/edicion-de-cobro';
import { totalesDelCarrito } from '@/modulos/cuentas-por-cobrar/composables/edicion-de-venta';
import { resumenDeLaCondicion } from '@/modulos/cuentas-por-cobrar/composables/ventas/condicion-de-venta';
import DetalleDeTrabajadores from '@/modulos/cultivos/componentes/labores/DetalleDeTrabajadores.vue';
import { desmontarCampos, montarCampo, textoEnPantalla, type CampoFalso } from './campo.soporte';

beforeAll(() => {
  setActivePinia(createPinia());
  const nada = () => undefined;
  vi.stubGlobal('document', {
    activeElement: null,
    body: { style: {} },
    addEventListener: nada,
    removeEventListener: nada,
  });
  vi.stubGlobal('window', { addEventListener: nada, removeEventListener: nada });
});
afterEach(desmontarCampos);
afterAll(() => vi.unstubAllGlobals());

function montar(componente: Component, props: Record<string, unknown>) {
  const nodos: CampoFalso[] = [];
  const campos = montarCampo({ render: () => h(componente, props) }, [], nodos);
  return { campos, texto: () => textoEnPantalla(nodos) };
}

const linea = (debe: string, haber: string) => ({ ...lineaVacia(), debe, haber });

describe('ningún total ni aviso sale de una cifra mal escrita', () => {
  it('la partida no dice que cuadra ni propone lo que falta', () => {
    const lineas = [linea('100', ''), linea('', '100'), linea('-5', '')];
    const { texto } = montar(ResumenDeCuadre, { totales: totalesDe(lineas) });

    expect(texto()).toContain('Hay cifras por revisar');
    expect(texto()).toContain('por revisar');
    expect(texto()).not.toContain('cuadra.');
    expect(texto()).not.toContain('100.00');
    expect([lineaQueCuadra(lineas).debe, lineaQueCuadra(lineas).haber]).toEqual(['', '']);
  });

  it.each(['-5', '1.23456', '1,50'])('el mostrador no da total con «%s» de cantidad', (cantidad) => {
    const lineas = [
      { productoId: 'a', nombre: 'Cemento', precioEnCentavos: 9500, cantidad, descuento: null },
      { productoId: 'b', nombre: 'Foco', precioEnCentavos: 2200, cantidad: '1', descuento: null },
    ];
    const { texto } = montar(CarritoDeVenta, {
      lineas,
      detalles: {},
      porMonto: new Map(),
      totales: totalesDelCarrito(lineas),
      problema: 'x',
      puedeCobrar: true,
    });

    expect(texto()).toContain('Hay cifras por revisar');
    expect(texto()).toContain('Por revisar');
    expect(texto()).not.toMatch(/Cobrar Q|Q\s?0\.00/);
  });

  it.each(['-5', '1.234', '1,50'])('el pedido con anticipo «%s» no dice cuánto se cobra al entregar', (monto) => {
    const pagos = [{ ...pagoVacio(1, 'efectivo', 0), monto, recibido: '100' }];
    const eleccion = { condicion: 'contado' as const, esPedido: true, dejaAnticipo: true };
    const frases = resumenDeLaCondicion(
      { eleccion, total: 9500, pagado: 0, conCliente: true, porRevisar: true },
      String,
    );

    expect(frases).toEqual(['Es un pedido: no sale del inventario hasta entregarlo.', 'Hay cifras por revisar.']);
    expect(vueltoTotal(pagos, [])).toBeNull();
    const { texto } = montar(PagosDeLaVenta, { medios: [], tope: 9500, pagado: 0, exacto: true, modelValue: pagos });
    expect(texto()).toContain('Hay cifras por revisar');
    expect(texto()).not.toContain('Faltan');
  });
});

describe('«Anotar cada trabajador» sin jornaleros', () => {
  const conRutas = (props: Record<string, unknown>) =>
    defineComponent(() => {
      const router = createRouter({
        history: createMemoryHistory(),
        routes: [{ path: '/j', name: 'cultivos.jornaleros', component: {} }],
      });
      provide(routerKey, router);
      provide(routeLocationKey, router.currentRoute.value);
      return () => h(DetalleDeTrabajadores, props as never);
    });
  const sinNadie = (puedeRegistrar: boolean) => {
    const trabajadores = ref([{ clave: 1, jornaleroId: null, jornales: '1' }]);
    return montar(conRutas({ jornaleros: [], sinIgss: [], puedeRegistrar, modelValue: trabajadores.value }), {});
  };

  it('dice dónde registrarlos a quien tiene permiso', () => {
    expect(sinNadie(true).texto()).toContain('Regístrelos en');
  });

  it('sin permiso no manda a registrarlos', () => {
    const { texto } = sinNadie(false);

    expect(texto()).toContain('Todavía no hay jornaleros');
    expect(texto()).not.toContain('Regístrelos');
  });
});
