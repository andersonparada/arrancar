import { ref } from 'vue';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';

const error = vi.fn();
const cargar = vi.fn();
const marcarProbado = vi.fn();
const marcarProbadoDelFormato = vi.fn();
const pruebaDeVersion = vi.fn();
const pruebaDeChequera = vi.fn();
const pruebaDeFormato = vi.fn();
const pruebaDePlantilla = vi.fn();
let traer: () => Promise<unknown> = () => Promise.resolve(null);
vi.mock('@/modulos/core/almacenes/avisos', () => ({
  usarAvisos: () => ({ exito: vi.fn(), error, cerrarErrores: vi.fn() }),
}));
vi.mock('@/modulos/core/composables/usar-papel-impreso', () => ({ usarPapelImpreso: vi.fn() }));
vi.mock('@/modulos/core/composables/usar-carga', () => ({
  usarCarga: (cargador: () => Promise<unknown>) => ({
    traer: (traer = cargador),
    datos: ref({ huella: 'vieja', probado: false, cheque: { papel: {} } }),
    cargando: ref(false),
    cargar,
  }),
}));
vi.mock('../../servicios/chequeras.api', () => ({
  apiChequeras: {
    marcarProbado: (...a: unknown[]) => marcarProbado(...a),
    prueba: (...a: unknown[]) => pruebaDeChequera(...a),
  },
}));
vi.mock('../../servicios/formatos-de-cheque.api', () => ({
  apiFormatosDeCheque: {
    marcarProbado: (...a: unknown[]) => marcarProbadoDelFormato(...a),
    pruebaDeFormato: (...a: unknown[]) => pruebaDeFormato(...a),
    pruebaDePlantilla: (...a: unknown[]) => pruebaDePlantilla(...a),
  },
}));
vi.mock('../../servicios/plantillas-de-cheque.api', () => ({
  apiPlantillasDeCheque: { prueba: (...a: unknown[]) => pruebaDeVersion(...a) },
}));

import { usarPruebaDeAlineacion } from './usar-prueba-de-alineacion';

describe('usarPruebaDeAlineacion', () => {
  beforeEach(() => {
    vi.stubGlobal('window', { print: vi.fn() });
    cargar.mockReset();
    marcarProbado.mockReset();
    marcarProbadoDelFormato.mockReset();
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

  it('trae la prueba según el origen: versión de base, chequera, formato o plantilla', async () => {
    usarPruebaDeAlineacion({ version: { clave: 'cheque_suelto', numero: 3 }, formatoId: 'f1' });
    await traer();
    expect(pruebaDeVersion).toHaveBeenCalledWith('cheque_suelto', 3);
    usarPruebaDeAlineacion({ chequeraId: 'c1' });
    await traer();
    expect(pruebaDeChequera).toHaveBeenCalledWith('c1');
    usarPruebaDeAlineacion({ formatoId: 'f1' });
    await traer();
    expect(pruebaDeFormato).toHaveBeenCalledWith('f1');
    usarPruebaDeAlineacion({ plantilla: 'cheque_suelto' });
    await traer();
    expect(pruebaDePlantilla).toHaveBeenCalledWith('cheque_suelto');
  });

  it('confirma con la huella sobre el formato, y la versión de una base no se confirma', async () => {
    marcarProbadoDelFormato.mockResolvedValue(undefined);
    await usarPruebaDeAlineacion({ formatoId: 'f1' }).marcarAlineada();
    expect(marcarProbadoDelFormato).toHaveBeenCalledWith('f1', 'vieja');
    await usarPruebaDeAlineacion({ version: { clave: 'cheque_suelto', numero: 3 } }).marcarAlineada();
    expect(marcarProbado).not.toHaveBeenCalled();
    expect(marcarProbadoDelFormato).toHaveBeenCalledOnce();
  });

  it('con 409 en un formato guardado también pide imprimir de nuevo', async () => {
    marcarProbadoDelFormato.mockRejectedValue(new ErrorApi(409, { codigo: 'x', mensaje: 'vencida' }));
    const p = usarPruebaDeAlineacion({ formatoId: 'f1' });
    p.imprimir();
    await p.marcarAlineada();
    expect(cargar).toHaveBeenCalledOnce();
    expect(p.impresa.value).toBe(false);
  });
});
