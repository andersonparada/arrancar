import { createPinia, setActivePinia } from 'pinia';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { h, nextTick, ref } from 'vue';
import { desmontarCampos, montarCampo, teclear } from '@/modulos/core/componentes/campo.soporte';
import { loteNuevo, type EdicionDeLote } from '../../../composables/lotes/edicion-de-lote';
import { conPropuestaDeVarios } from '../../../composables/lotes/lote-de-varios';
import type { PropuestaDeLote } from '../../../servicios/lotes.api';
import CamposDeVarios from './CamposDeVarios.vue';

beforeAll(() => {
  const nada = () => undefined;
  vi.stubGlobal('document', { activeElement: null, addEventListener: nada, removeEventListener: nada });
  vi.stubGlobal('window', { addEventListener: nada, removeEventListener: nada });
});
afterEach(desmontarCampos);
afterAll(() => vi.unstubAllGlobals());

const libra = { unidadId: 'lb', unidadNombre: 'Libra' };
const PROPUESTA: PropuestaDeLote = {
  ...{ recetaId: 'r', rinde: 'varios', fecha: '2026-12-31', preparada: '480', rendimiento: '480' },
  ...{ unidadNombre: 'Libra', preparacion: null, gastos: null, pideCodigoDeLote: false, llevaVencimiento: false },
  venceEl: null,
  ingredientes: [
    {
      ...{ renglonId: 'base', nombre: 'Canal', esBase: true },
      opciones: [{ articuloId: 'canal', articuloNombre: 'Canal', cantidad: '480', principal: true, ...libra }],
    },
  ],
  productos: [
    {
      articuloId: 'lomo',
      articuloNombre: 'Lomo',
      clase: 'principal',
      ...libra,
      llevaVencimiento: false,
      venceEl: null,
    },
  ],
};

describe('lo que salió, en la pantalla', () => {
  it('escribir un peso cambia la edición completa y anula lo ya contestado', async () => {
    setActivePinia(createPinia());
    const inicial = conPropuestaDeVarios({ ...loteNuevo('c', '2026-12-31'), recetaId: 'r' }, PROPUESTA, null);
    const edicion = ref<EdicionDeLote>({ ...inicial, respuestaDelRendimiento: 'normal' });
    const antes = edicion.value;
    const datos = () => ({
      ...{ modelValue: edicion.value, propuesta: PROPUESTA, preguntas: null, errores: {} },
      opciones: { hoy: '2026-12-31', recetas: [], bodegas: [], ultima: null },
      'onUpdate:modelValue': (nueva: EdicionDeLote) => void (edicion.value = nueva),
    });
    const casillas = montarCampo({ render: () => h(CamposDeVarios, datos()) });

    // La primera casilla es la materia prima; la segunda, el peso del lomo.
    teclear(casillas[1]!, '45');
    await nextTick();

    expect(edicion.value).not.toBe(antes);
    expect(antes.productos[0]!.buena).toBe('');
    expect(edicion.value.productos[0]!.buena).toBe('45');
    expect(edicion.value.respuestaDelRendimiento).toBeNull();
  });
});
