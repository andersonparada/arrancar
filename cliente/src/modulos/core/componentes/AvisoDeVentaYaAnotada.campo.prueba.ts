import { createPinia, setActivePinia } from 'pinia';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { h } from 'vue';
import { usarSesion } from '../almacenes/sesion';
import { apiSesion } from '../servicios/sesion.api';
import AvisoDeVentaYaAnotada from './AvisoDeVentaYaAnotada.vue';
import { desmontarCampos, montarCampo, textoEnPantalla, type CampoFalso } from './campo.soporte';

beforeAll(() => {
  const nada = () => undefined;
  vi.stubGlobal('document', { activeElement: null, addEventListener: nada, removeEventListener: nada });
  vi.stubGlobal('window', { addEventListener: nada, removeEventListener: nada });
});
afterEach(() => (desmontarCampos(), vi.restoreAllMocks()));
afterAll(() => vi.unstubAllGlobals());

async function textoCon(modulosActivos: string[]): Promise<string> {
  setActivePinia(createPinia());
  vi.spyOn(apiSesion, 'obtener').mockResolvedValue({ permisos: [], modulosActivos, configuracion: {} } as never);
  await usarSesion().cargar();
  const nodos: CampoFalso[] = [];
  montarCampo({ render: () => h(AvisoDeVentaYaAnotada) }, [], nodos);
  return textoEnPantalla(nodos);
}

describe('el aviso al registrar la factura de una venta', () => {
  it('con Ventas y cobros advierte que el ingreso saldría dos veces', async () => {
    expect(await textoCon(['cuentas-por-cobrar'])).toContain('el ingreso saldría dos veces');
  });

  it('sin Ventas y cobros no dice nada', async () => {
    expect(await textoCon(['libro-de-ventas'])).not.toContain('venta');
  });
});
