import { createPinia, setActivePinia } from 'pinia';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { h, nextTick, ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { montarCampo, teclear, textoEnPantalla, type CampoFalso } from '@/modulos/core/componentes/campo.soporte';
import { apiSesion } from '@/modulos/core/servicios/sesion.api';
import { apiMostrador } from '../servicios/mostrador.api';
import VentanaDeCobro from './VentanaDeCobro.vue';

beforeAll(() => {
  const nada = () => undefined;
  vi.stubGlobal('document', {
    activeElement: null,
    body: { style: {} },
    addEventListener: nada,
    removeEventListener: nada,
  });
  vi.stubGlobal('window', { addEventListener: nada, removeEventListener: nada });
  vi.stubGlobal('requestAnimationFrame', nada);
});
// Lo montado no se desmonta: sin árbol de verdad no se pueden quitar las dos ventanas de la raíz.
afterAll(() => (vi.unstubAllGlobals(), vi.restoreAllMocks()));

/** La ventana de cobro al crédito de un comprador que todavía no está registrado. */
async function cobrarAlFiado(permisos: string[]): Promise<string> {
  setActivePinia(createPinia());
  vi.spyOn(apiSesion, 'obtener').mockResolvedValue({ permisos, modulosActivos: [], configuracion: {} } as never);
  await usarSesion().cargar();
  const abierta = ref(false);
  const nodos: CampoFalso[] = [];
  const props = () => ({
    abierta: abierta.value,
    totalEnCentavos: 1000,
    medios: [],
    motivoPedido: false,
    cobrando: false,
    permisos: { puedeFiar: true, esDirecta: true, cajaEncendida: true, cartera: true, pedidos: false },
    problemaSinPedido: null,
    esPedido: false,
  });
  vi.spyOn(apiMostrador, 'buscarClientes').mockResolvedValue([]);
  const campos = montarCampo({ render: () => h(VentanaDeCobro, props()) }, [], nodos);
  abierta.value = true;
  await nextTick();
  teclear(
    campos.find((campo) => campo.type === 'search')!,
    'Juan Coyote',
  );
  await vi.waitFor(() => expect(textoEnPantalla(nodos)).toContain('No se encontró'));
  return textoEnPantalla(nodos);
}

describe('cobrar a un comprador no registrado', () => {
  it('quien puede registrar clientes lo hace desde «Cobrar»; los demás ven a quién pedirlo', async () => {
    expect(await cobrarAlFiado(['terceros.crear', 'clientes.crear'])).toContain('Registrar cliente nuevo');

    const sinPermiso = await cobrarAlFiado(['terceros.crear']);
    expect(sinPermiso).not.toContain('Registrar cliente nuevo');
    expect(sinPermiso).toContain('pida que lo registren en Clientes.');
  });
});
