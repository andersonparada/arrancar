import { createPinia, setActivePinia } from 'pinia';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { h, nextTick, ref } from 'vue';
import {
  desmontarCampos,
  montarCampo,
  sigueEnPantalla,
  teclear,
  textoEnPantalla,
  type CampoFalso,
} from '@/modulos/core/componentes/campo.soporte';
import { loteNuevo, type EdicionDeLote } from '../../composables/lotes/edicion-de-lote';
import PreguntasQuePaso from './PreguntasQuePaso.vue';

beforeAll(() => {
  const nada = () => undefined;
  vi.stubGlobal('document', { activeElement: null, addEventListener: nada, removeEventListener: nada });
  vi.stubGlobal('window', { addEventListener: nada, removeEventListener: nada });
});
afterEach(desmontarCampos);
afterAll(() => vi.unstubAllGlobals());

const OPCION = { articuloId: 'fresa', articuloNombre: 'Fresa', cantidad: '75', principal: true };
const FILA = {
  ...{ renglonId: 'f', nombre: 'Fresa', articuloId: 'fresa', cantidad: '75', perdida: '10' },
  ...{ causa: null, respuesta: null },
  opciones: [{ ...OPCION, unidadId: 'l', unidadNombre: 'lb' }],
};
const POR = { ingredientes: [{ renglonId: 'f', nombre: 'Fresa' }], rendimiento: false };

function montar() {
  setActivePinia(createPinia());
  const edicion = ref<EdicionDeLote>({ ...loteNuevo('c', '2026-01-01'), filas: [FILA] });
  const nodos: CampoFalso[] = [];
  const poner = (nueva: EdicionDeLote) => void (edicion.value = nueva);
  const datos = () => ({ modelValue: edicion.value, por: POR, unidad: 'lb', errores: {} });
  const [casilla] = montarCampo(
    { render: () => h(PreguntasQuePaso, { ...datos(), 'onUpdate:modelValue': poner }) },
    [],
    nodos,
  );
  return { casilla: casilla!, edicion, texto: () => textoEnPantalla(nodos.filter(sigueEnPantalla)) };
}

describe('lo perdido bajo «¿Qué pasó?»', () => {
  it.each(['', '0'])('al corregirlo dejando «%s», la casilla y su botón siguen a la vista', async (escrito) => {
    const { casilla, edicion, texto } = montar();
    expect(texto()).toContain('¿cuánto se echó a perder?');

    teclear(casilla, escrito);
    await nextTick();

    expect(edicion.value.filas[0]!.perdida).toBe(escrito);
    expect(sigueEnPantalla(casilla)).toBe(true);
    expect(texto()).toContain('Se echó a perder o se dañó');
  });
});
