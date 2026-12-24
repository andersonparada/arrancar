import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { effectScope, nextTick } from 'vue';
import { createPinia, setActivePinia } from 'pinia';
import { apiDiasDeCuadrilla, type CuadrillaParaElDia } from '../../servicios/dias-de-cuadrilla.api';
import { diaGuardadoDePrueba } from './dia-guardado.soporte';
import { pantallaDePrueba } from './pantalla-de-prueba.soporte';
import { usarDiaDeCuadrilla } from './usar-dia-de-cuadrilla';

const cuadrilla: CuadrillaParaElDia = {
  id: 'cuadrilla',
  nombre: 'La uno',
  localidadId: 'finca-nueva',
  localidadNombre: 'Finca nueva',
  departamentoCodigo: null,
  municipioCodigo: null,
};
const alDia = async () => {
  for (let i = 0; i < 10; i++) await nextTick();
  await new Promise((listo) => setTimeout(listo, 0));
};

let ambito = effectScope();

beforeEach(() => {
  setActivePinia(createPinia());
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined });
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  ambito = effectScope();
});
afterEach(() => {
  ambito.stop();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** Como lo hace la pantalla al entrar por `?dia=…`. */
async function abrirElEnlace(cuadrillas: CuadrillaParaElDia[]) {
  vi.spyOn(apiDiasDeCuadrilla, 'cuadrillas').mockResolvedValue(cuadrillas);
  const pedir = vi
    .spyOn(apiDiasDeCuadrilla, 'pantalla')
    .mockImplementation((consulta) => Promise.resolve({ ...pantallaDePrueba(), ...consulta }));
  const dia = ambito.run(() => usarDiaDeCuadrilla(() => Promise.resolve(true)))!;
  const enlazado = diaGuardadoDePrueba();
  dia.enlazado.value = enlazado;
  dia.cuadrillaId.value = enlazado.cuadrillaId;
  dia.fecha.value = enlazado.fecha;
  await dia.recargarCuadrillas();
  await alDia();
  return { dia, pedir };
}

describe('abrir un día desde los pendientes', () => {
  it('lo pide en la finca donde se anotó, aunque la cuadrilla ya esté en otra', async () => {
    const { dia, pedir } = await abrirElEnlace([cuadrilla]);

    expect(pedir).toHaveBeenLastCalledWith({ cuadrillaId: 'cuadrilla', localidadId: 'finca', fecha: '2027-01-12' });
    expect(dia.diaCerrado.value).toBeNull();

    dia.fecha.value = '2027-01-13';
    await alDia();
    expect(pedir).toHaveBeenLastCalledWith(expect.objectContaining({ localidadId: 'finca-nueva' }));
  });

  it('con la cuadrilla cerrada lo deja leer, y se puede pasar a otro', async () => {
    const otra = { ...cuadrilla, id: 'otra' };
    const { dia, pedir } = await abrirElEnlace([otra]);

    expect(dia.diaCerrado.value?.id).toBe('dia');
    expect(pedir).not.toHaveBeenCalled();

    dia.dejarElEnlace();
    await alDia();
    expect(dia.diaCerrado.value).toBeNull();
    expect(dia.cuadrillaId.value).toBe('otra');
  });
});
