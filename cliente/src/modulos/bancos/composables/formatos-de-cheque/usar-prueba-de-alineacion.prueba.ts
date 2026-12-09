import { ref } from 'vue';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';

const error = vi.fn();
const cargar = vi.fn();
const marcarProbado = vi.fn();
vi.mock('@/modulos/core/almacenes/avisos', () => ({ usarAvisos: () => ({ exito: vi.fn(), error }) }));
vi.mock('@/modulos/core/composables/usar-papel-impreso', () => ({ usarPapelImpreso: vi.fn() }));
vi.mock('@/modulos/core/composables/usar-carga', () => ({
  usarCarga: () => ({
    datos: ref({ huella: 'vieja', probado: false, cheque: { papel: {} } }),
    cargando: ref(false),
    cargar,
  }),
}));
vi.mock('../../servicios/chequeras.api', () => ({
  apiChequeras: { marcarProbado: (...a: unknown[]) => marcarProbado(...a) },
}));
vi.mock('../../servicios/formatos-de-cheque.api', () => ({ apiFormatosDeCheque: {} }));

import { usarPruebaDeAlineacion } from './usar-prueba-de-alineacion';

describe('usarPruebaDeAlineacion', () => {
  beforeEach(() => {
    vi.stubGlobal('window', { print: vi.fn() });
    cargar.mockReset();
    marcarProbado.mockReset();
  });

  it('con 409 recarga la prueba y pide imprimirla de nuevo', async () => {
    marcarProbado.mockRejectedValue(new ErrorApi(409, { codigo: 'x', mensaje: 'imprímala de nuevo' }));
    const p = usarPruebaDeAlineacion({ chequeraId: 'c1' });
    p.imprimir();
    expect(p.impresa.value).toBe(true);
    await p.marcarAlineada();
    expect(cargar).toHaveBeenCalledOnce();
    expect(p.impresa.value).toBe(false);
    expect(error).toHaveBeenCalledWith('imprímala de nuevo');
  });

  it('otro error no recarga la prueba', async () => {
    marcarProbado.mockRejectedValue(new ErrorApi(500, { codigo: 'x', mensaje: 'falló' }));
    const p = usarPruebaDeAlineacion({ chequeraId: 'c1' });
    p.imprimir();
    await p.marcarAlineada();
    expect(cargar).not.toHaveBeenCalled();
    expect(p.impresa.value).toBe(true);
  });
});
