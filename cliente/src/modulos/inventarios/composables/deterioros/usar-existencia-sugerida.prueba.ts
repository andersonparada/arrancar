import { nextTick, ref } from 'vue';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { edicionDeDeterioroNueva, type EdicionDeDeterioro } from './edicion-de-deterioro';
import { saldoAlCierre, usarExistenciaSugerida } from './usar-existencia-sugerida';

const kardex = vi.fn();
vi.mock('../../servicios/existencias.api', () => ({ apiExistencias: { kardex: (...a: unknown[]) => kardex(...a) } }));

const renglones = (...saldos: string[]) => ({ renglones: saldos.map((saldoCantidad) => ({ saldoCantidad })) });
const esperar = async () => {
  await nextTick();
  await Promise.resolve();
  await Promise.resolve();
  await nextTick();
};

describe('saldoAlCierre', () => {
  it('toma el saldo del último renglón y 0 si no hay', () => {
    expect(saldoAlCierre(renglones('4', '10') as never)).toBe('10');
    expect(saldoAlCierre(renglones() as never)).toBe('0');
  });
});

describe('usarExistenciaSugerida', () => {
  beforeEach(() => kardex.mockReset());

  function preparar() {
    const edicion = ref<EdicionDeDeterioro>({ ...edicionDeDeterioroNueva(), fecha: '2026-11-30' });
    return { edicion, existencia: usarExistenciaSugerida(edicion) };
  }

  it('pide el kardex de la empresa hasta la fecha del cierre', async () => {
    kardex.mockResolvedValue(renglones('10'));
    const { edicion, existencia } = preparar();
    edicion.value.articuloId = 'a';
    await esperar();
    expect(kardex).toHaveBeenCalledWith('a', { hasta: '2026-11-30' });
    expect(existencia.value).toBe('10');
    expect(edicion.value.cantidadEvaluada).toBe('10');
  });

  it('reemplaza la propuesta al cambiar de artículo o de fecha', async () => {
    kardex
      .mockResolvedValueOnce(renglones('10'))
      .mockResolvedValueOnce(renglones('50'))
      .mockResolvedValueOnce(renglones('7'));
    const { edicion } = preparar();
    edicion.value.articuloId = 'a';
    await esperar();
    edicion.value.articuloId = 'b';
    await esperar();
    expect(edicion.value.cantidadEvaluada).toBe('50');
    edicion.value.fecha = '2026-10-31';
    await esperar();
    expect(edicion.value.cantidadEvaluada).toBe('7');
  });

  it('respeta la cantidad escrita a mano', async () => {
    kardex.mockResolvedValueOnce(renglones('10')).mockResolvedValueOnce(renglones('50'));
    const { edicion } = preparar();
    edicion.value.articuloId = 'a';
    await esperar();
    edicion.value.cantidadEvaluada = '3';
    edicion.value.articuloId = 'b';
    await esperar();
    expect(edicion.value.cantidadEvaluada).toBe('3');
  });
});
