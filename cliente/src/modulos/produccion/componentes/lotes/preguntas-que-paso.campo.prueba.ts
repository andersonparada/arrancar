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

function montar(lote: Partial<EdicionDeLote> = { filas: [FILA] }, por = POR, algoSePerdio = false) {
  setActivePinia(createPinia());
  const edicion = ref<EdicionDeLote>({ ...loteNuevo('c', '2026-01-01'), ...lote });
  const nodos: CampoFalso[] = [];
  const poner = (nueva: EdicionDeLote) => void (edicion.value = nueva);
  const datos = () => ({ modelValue: edicion.value, por, algoSePerdio, unidad: 'lb', errores: {} });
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

const DE_RENDIMIENTO = { ingredientes: [], rendimiento: true };
const salio = (producida: string, danada = '') => ({ preparada: '100.0000', producida, danada });

describe('la pregunta del rendimiento con lo dañado anotado', () => {
  it('dice el total y sus partes, y deja ver lo dañado y su causa', () => {
    const { casilla, texto } = montar(salio('70', '10'), DE_RENDIMIENTO);

    expect(texto()).toContain('salieron 80 lb: 70 en buen estado y 10 con daño');
    expect(sigueEnPantalla(casilla)).toBe(true);
    expect(casilla.value).toBe('10');
    expect(texto()).toContain('Por qué se dañó el producto');
    expect(texto()).toContain('Es por lo que se echó a perder');
    expect(texto()).not.toContain('No se perdió nada');
  });

  it('si salieron de más, lo dañado no se ofrece como explicación y avisa del doble conteo', () => {
    const { casilla, texto } = montar(salio('100', '20'), DE_RENDIMIENTO);

    expect(texto()).toContain('salieron 120 lb: 100 en buen estado y 20 con daño');
    expect(sigueEnPantalla(casilla)).toBe(true);
    expect(texto()).not.toContain('echó a perder');
    expect(texto()).not.toContain('No se perdió nada');
    expect(texto()).toContain('¿Contó lo dañado junto con lo bueno?');
  });

  it('al corregir lo dañado se vuelve a contestar, salvo «se echó a perder» si aún lo explica', async () => {
    const lote = { ...salio('70', '10'), respuestaDelRendimiento: 'perdio' as const };
    const { casilla, edicion, texto } = montar(lote, DE_RENDIMIENTO);

    teclear(casilla, '15');
    await nextTick();
    expect(edicion.value.respuestaDelRendimiento).toBe('perdio');

    teclear(casilla, '40');
    await nextTick();
    expect(edicion.value.respuestaDelRendimiento).toBeNull();
    expect(texto()).not.toContain('Es por lo que se echó a perder');
    expect(sigueEnPantalla(casilla)).toBe(true);
  });

  it('al borrar lo dañado la casilla se queda', async () => {
    const { casilla, texto } = montar(salio('70', '10'), DE_RENDIMIENTO);

    teclear(casilla, '');
    await nextTick();

    expect(sigueEnPantalla(casilla)).toBe(true);
    expect(texto()).toContain('salieron 70 lb');
  });

  it('cuando lo anotado ya cuadra no hay nada que contestar y la casilla no se mueve', async () => {
    const { casilla, texto } = montar(salio('70', '10'), DE_RENDIMIENTO);

    teclear(casilla, '30');
    await nextTick();

    expect(sigueEnPantalla(casilla)).toBe(true);
    expect(texto()).toContain('Ya cuadra con lo que preparó');
    expect(texto()).not.toContain('Así sale normalmente');
    expect(texto()).not.toContain('Anoté mal');
  });

  it('con «Algo se echó a perder» hay dónde escribirlo aunque salieran de más', () => {
    const { casilla } = montar(salio('120'), DE_RENDIMIENTO, true);

    expect(sigueEnPantalla(casilla)).toBe(true);
  });
});
