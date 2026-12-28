import { createPinia, setActivePinia } from 'pinia';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { h, ref } from 'vue';
import { montarCampo, textoEnPantalla, type CampoFalso } from '@/modulos/core/componentes/campo.soporte';
import { apiMonedas } from '@/modulos/core/servicios/monedas.api';
import { contratoNuevo as edicionVacia } from '../../composables/contratos/edicion-de-contrato';
import { usarReferenciasDeContrato } from '../../composables/contratos/usar-referencias-de-contrato';
import { apiContratos } from '../../servicios/contratos.api';
import CamposDeContrato from './CamposDeContrato.vue';

const AVISO = 'Regístrelo antes en Clientes o Proveedores';

beforeAll(() => {
  const nada = () => undefined;
  vi.stubGlobal('document', { activeElement: null, addEventListener: nada, removeEventListener: nada });
  vi.stubGlobal('window', { addEventListener: nada, removeEventListener: nada });
});
afterAll(() => (vi.unstubAllGlobals(), vi.restoreAllMocks()));

/** Lo que se lee en el contrato nuevo cuando el servidor ya respondió con esas contrapartes. */
async function contratoNuevo(contrapartes: { id: string; nombre: string }[]): Promise<string> {
  setActivePinia(createPinia());
  const catalogos = { localidades: [], contrapartes, parcelas: [], articulos: [], unidades: [] };
  const pedir = vi.spyOn(apiContratos, 'catalogos').mockResolvedValue(catalogos);
  vi.spyOn(apiMonedas, 'listar').mockResolvedValue([]);
  const nodos: CampoFalso[] = [];
  const pantalla = {
    setup() {
      const edicion = ref(edicionVacia());
      const referencias = usarReferenciasDeContrato(edicion, ref({ contraparte: null, articulo: null, unidad: null }));
      return () => h(CamposDeContrato, { modelValue: edicion.value, errores: {}, referencias, cubiertas: [] });
    },
  };
  montarCampo(pantalla, [], nodos);
  await vi.waitFor(() => expect(pedir).toHaveBeenCalled());
  await new Promise((seguir) => setTimeout(seguir));
  return textoEnPantalla(nodos);
}

describe('el selector «Con quién» de un contrato nuevo', () => {
  it('sin clientes ni proveedores dice dónde registrarlo; con alguno, no', async () => {
    expect(await contratoNuevo([])).toContain(AVISO);
    expect(await contratoNuevo([{ id: 't1', nombre: 'Juan Pérez' }])).not.toContain(AVISO);
  });
});
