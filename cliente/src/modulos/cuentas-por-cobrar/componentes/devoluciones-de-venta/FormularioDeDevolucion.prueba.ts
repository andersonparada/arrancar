import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createSSRApp, h, ref } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { createMemoryHistory, createRouter } from 'vue-router';
import {
  repartoDeLaEdicion,
  edicionInicial,
} from '../../composables/devoluciones-de-venta/edicion-de-devolucion-de-venta';
import type { DatosParaDevolver } from '../../servicios/devoluciones-de-venta.api';
import type { Venta } from '../../servicios/ventas.api';
import FormularioDeDevolucion from './FormularioDeDevolucion.vue';

const datos = (clase: 'formal' | 'control'): DatosParaDevolver => ({
  ...{ ventaId: 'v1', clase, numeroImpreso: 'CV-1', fecha: '2026-02-01', nombreDelCliente: 'Juan' },
  ...{
    total: '20.00',
    deudaDeLaVenta: '5.00',
    retenido: '0.00',
    maximoPorDevolver: '1120.00',
    destinosPosibles: ['entregar', 'a_favor'],
    pagadaConCheque: false,
  },
  ...{ plazoVencido: false, montoSinAutorizacion: '0.00' },
  lineas: [
    {
      ...{ lineaId: 'l1', lineaDeComboId: null, descripcion: 'Refresco', tipo: 'articulo', porDescargar: false },
      ...{ vendida: '2.0000', devuelta: '0.0000', porDevolver: '2.0000', total: '20.00', devuelto: '0.00' },
      salidas: [],
    },
  ],
  entrega: {
    ...{ deTurno: true, mediosDelPago: ['efe'], bancos: null },
    turno: { id: 't1', responsableId: 'u9', responsable: 'marta' },
    medios: [{ id: 'efe', nombre: 'Efectivo', esEfectivo: true, esCheque: false }],
  },
});

async function pintar(clase: 'formal' | 'control', sobre = datos(clase)): Promise<string> {
  const preparada = { datos: sobre, venta: { id: 'v1', cajaId: 'c1' } as Venta };
  const edicion = { ...edicionInicial(preparada.datos, { hoy: '2026-02-03' }), destino: 'entregar' as const };
  edicion.cantidades = { l1: '2' };
  const props = {
    ...{ preparada, modelValue: edicion, reparto: repartoDeLaEdicion(preparada.datos, edicion) },
    ...{ todaLaVenta: true, errores: {}, enviando: false },
    soporte: { archivo: ref(null), subiendo: ref(false), subir: vi.fn(), quitar: vi.fn() },
    busqueda: { texto: ref(''), resultados: ref([]), buscando: ref(false), buscado: ref(false) },
  };
  const enrutador = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/', name: 'cuentas-por-cobrar.venta', component: { render: () => null } }],
  });
  const app = createSSRApp({ render: () => h(FormularioDeDevolucion, props) });
  app.use(enrutador).directive('permiso', {});
  return renderToString(app);
}

beforeEach(() => {
  setActivePinia(createPinia());
  // Sin navegador: las listas desplegables solo necesitan poder escuchar el desplazamiento.
  vi.stubGlobal('window', { addEventListener: vi.fn(), removeEventListener: vi.fn() });
});

describe('el formulario de devolución', () => {
  it('con certificador no pide escribir la nota ni permiso de transcribir: ofrece pedirla', async () => {
    const certificador = {
      ...{ camino: 'nota_del_certificador' as const, tipoDeNota: 'NCRE' as const, puedeEntregarDinero: false },
      ...{ sinCliente: false, porCompletar: null, esperando: false, avisos: [] },
    };

    const html = await pintar('formal', { ...datos('formal'), certificador });

    expect(html).toContain('Pedir la nota de crédito');
    expect(html).toContain('no hay que escribirla');
    expect(html).not.toContain('La nota de la factura');
    expect(html).not.toContain('permiso de transcribir');
  });

  it('muestra qué vuelve, el dinero que sobra y quien responde por el turno; sin factura no pide nota', async () => {
    const html = await pintar('control');

    expect(html).toContain('Refresco');
    expect(html).toContain('Dejar a favor');
    expect(html).toContain('marta');
    expect(html).not.toContain('La nota de la factura');
  });

  it('con factura pide la nota y, sin permiso de transcribir, lo dice', async () => {
    const html = await pintar('formal');

    expect(html).toContain('La nota de la factura');
    expect(html).toContain('permiso de transcribir');
  });

  it('de lo que se hace al momento pregunta qué pasó, sin nada marcado', async () => {
    const sobre = datos('control');
    sobre.lineas[0] = { ...sobre.lineas[0]!, seHaceAlVender: true };

    const html = await pintar('control', sobre);

    expect(html).toContain('No se había preparado');
    expect(html).toContain('El cliente se lo comió o se lo quedó');
    expect(html).not.toMatch(/name="destino-l1"[^>]*checked|checked[^>]*name="destino-l1"/);
    expect(html).not.toContain('Lo que se perdió');
  });
});
