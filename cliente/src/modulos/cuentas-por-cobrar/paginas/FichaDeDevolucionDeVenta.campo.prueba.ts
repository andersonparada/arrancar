import { createPinia, setActivePinia } from 'pinia';
import { defineComponent, effectScope, h, provide } from 'vue';
import { createMemoryHistory, createRouter, routeLocationKey, routerKey } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import {
  desmontarCampos,
  montarCampo,
  textoEnPantalla,
  type CampoFalso,
} from '@/modulos/core/componentes/campo.soporte';
import { usarDevolverVenta } from '../composables/devoluciones-de-venta/usar-devolver-venta';
import {
  apiDevolucionesDeVenta,
  type DatosParaDevolver,
  type DevolucionDeVenta,
} from '../servicios/devoluciones-de-venta.api';
import { apiVentas, type Venta } from '../servicios/ventas.api';
import FichaDeDevolucionDeVenta from './FichaDeDevolucionDeVenta.vue';

const AVISO = 'La SAT podría no aceptar la rebaja del IVA.';

const DATOS: DatosParaDevolver = {
  ...{ ventaId: 'v1', clase: 'control', numeroImpreso: 'CV-1', fecha: '2026-02-01', nombreDelCliente: 'Juan' },
  ...{
    total: '20.00',
    deudaDeLaVenta: '0.00',
    retenido: '0.00',
    maximoPorDevolver: '1120.00',
    destinosPosibles: ['entregar'],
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
    ...{ deTurno: false, turno: null, mediosDelPago: ['efe'], bancos: null },
    medios: [{ id: 'efe', nombre: 'Efectivo', esEfectivo: true, esCheque: false }],
  },
};

/** Como la deja leer el servidor: sin los avisos, que solo vienen al registrarla. */
const LEIDA: DevolucionDeVenta = {
  ...{ id: 'd1', ventaId: 'v1', numero: 1, anioDeNumero: 2026, fecha: '2026-02-03', clase: 'control' },
  ...{ total: '10.00', aLaDeuda: '0.00', entregado: '10.00', aFavor: '0.00', referencia: null },
  ...{
    recibidoPor: 'Juan',
    motivo: 'Sobró',
    estado: 'vigente',
    fechaDeAnulacion: null,
    motivoDeAnulacion: null,
    fechaDeLaNota: null,
  },
  lineas: [{ lineaDeVentaId: 'l1', descripcion: 'Refresco', cantidad: '1.0000', monto: '10.00' }],
};

const VENTA = { id: 'v1', cajaId: 'c1', numero: 1, numeroImpreso: 'CV-1', nombreDelCliente: 'Juan' } as Venta;

async function registrarLaDevolucion(): Promise<void> {
  vi.spyOn(apiDevolucionesDeVenta, 'datos').mockResolvedValue(DATOS);
  vi.spyOn(apiDevolucionesDeVenta, 'registrar').mockResolvedValue({ ...LEIDA, avisos: [AVISO] });
  vi.spyOn(usarAvisos(), 'confirmar').mockResolvedValue(true);
  const pantalla = effectScope().run(() => usarDevolverVenta('v1'))!;
  await pantalla.cargar();
  Object.assign(pantalla.edicion.value!, { cantidades: { l1: '1' }, motivo: 'Sobró' });
  await pantalla.devolver();
}

function abrirLaConstancia(): CampoFalso[] {
  const enrutador = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:resto(.*)*', name: 'cuentas-por-cobrar.venta', component: { render: () => null } }],
  });
  const nodos: CampoFalso[] = [];
  const Envoltura = defineComponent({
    setup() {
      provide(routerKey, enrutador);
      provide(routeLocationKey, enrutador.currentRoute.value);
      return () => h(FichaDeDevolucionDeVenta, { devolucionId: 'd1' });
    },
  });
  montarCampo(Envoltura, [], nodos);
  return nodos;
}

beforeEach(() => {
  setActivePinia(createPinia());
  vi.stubGlobal('window', { addEventListener: () => undefined, removeEventListener: () => undefined });
  // Las ventanas, aun cerradas, sueltan el desplazamiento de la página.
  vi.stubGlobal('document', {
    body: { style: {} },
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  });
  vi.spyOn(apiVentas, 'obtener').mockResolvedValue(VENTA);
  vi.spyOn(apiDevolucionesDeVenta, 'obtener').mockResolvedValue(LEIDA);
});

afterEach(() => {
  desmontarCampos();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('la constancia recién registrada', () => {
  it('muestra los avisos que el servidor dio al registrar', async () => {
    await registrarLaDevolucion();

    const nodos = abrirLaConstancia();

    await vi.waitFor(() => expect(textoEnPantalla(nodos)).toContain(AVISO));
  });
});
