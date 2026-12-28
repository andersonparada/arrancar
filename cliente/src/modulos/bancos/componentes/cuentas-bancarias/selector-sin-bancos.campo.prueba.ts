import { createPinia, setActivePinia } from 'pinia';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { h, ref } from 'vue';
import { montarCampo, textoEnPantalla, type CampoFalso } from '@/modulos/core/componentes/campo.soporte';
import { apiBancos, type Banco } from '../../servicios/bancos.api';
import { apiCuentasBancarias } from '../../servicios/cuentas-bancarias.api';
import { edicionDe } from '../../composables/cuentas-bancarias/edicion-de-cuenta-bancaria';
import { usarReferenciasDeCuentaBancaria } from '../../composables/cuentas-bancarias/referencias-de-cuenta-bancaria';
import CamposDeCuentaBancaria from './CamposDeCuentaBancaria.vue';

beforeAll(() => {
  const nada = () => undefined;
  vi.stubGlobal('document', { activeElement: null, addEventListener: nada, removeEventListener: nada });
  vi.stubGlobal('window', { addEventListener: nada, removeEventListener: nada });
});
afterAll(() => (vi.unstubAllGlobals(), vi.restoreAllMocks()));

/** Lo que se lee en la cuenta bancaria nueva cuando el servidor ya respondió con esos bancos. */
async function cuentaNueva(bancos: Banco[]): Promise<string> {
  setActivePinia(createPinia());
  const listar = vi.spyOn(apiBancos, 'listar').mockResolvedValue(bancos);
  vi.spyOn(apiCuentasBancarias, 'listar').mockResolvedValue([]);
  const nodos: CampoFalso[] = [];
  const pantalla = {
    setup() {
      const edicion = ref(edicionDe());
      const referencias = usarReferenciasDeCuentaBancaria(edicion);
      return () =>
        h(CamposDeCuentaBancaria, { modelValue: edicion.value, errores: {}, referencias: referencias.value });
    },
  };
  montarCampo(pantalla, [], nodos);
  await vi.waitFor(() => expect(listar).toHaveBeenCalled());
  await new Promise((seguir) => setTimeout(seguir));
  return textoEnPantalla(nodos);
}

describe('el selector de banco de una cuenta nueva', () => {
  it('sin bancos dice qué crear antes; con alguno, no', async () => {
    expect(await cuentaNueva([])).toContain('Cree antes el banco');
    expect(await cuentaNueva([{ id: 'b1', nombre: 'Industrial' } as Banco])).not.toContain('Cree antes el banco');
  });
});
