import { beforeEach, describe, expect, it, vi } from 'vitest';
import { usarFormularioDeContrato } from './usar-formulario-de-contrato';

const api = vi.hoisted(() => ({ obtener: vi.fn(), registrar: vi.fn(), actualizar: vi.fn() }));
vi.mock('../../servicios/contratos.api', () => ({ apiContratos: api }));
vi.mock('vue-router', () => ({ useRoute: () => ({ query: {} }) }));
vi.mock('./usar-referencias-de-contrato', () => ({ usarReferenciasDeContrato: () => ({}) }));
vi.mock('@/modulos/core/almacenes/avisos', () => ({
  usarAvisos: () => ({ exito: vi.fn(), error: vi.fn(), confirmar: vi.fn() }),
}));
vi.mock('vue', async (importar) => {
  const vue: Record<string, unknown> = await importar();
  return { ...vue, onMounted: (funcion: () => void) => funcion() };
});

const esperar = () => new Promise((resolver) => setTimeout(resolver, 0));

describe('usarFormularioDeContrato', () => {
  beforeEach(() => {
    api.obtener.mockReset();
    api.registrar.mockReset();
    api.actualizar.mockReset();
  });

  it('si falla traer el contrato que se edita, marca el fallo y no registra uno nuevo al guardar', async () => {
    api.obtener.mockRejectedValue(new Error('Sin conexión'));
    const formulario = usarFormularioDeContrato('c-1');
    await esperar();
    expect(formulario.fallo.value).toBe(true);
    await formulario.guardar();
    expect(api.registrar).not.toHaveBeenCalled();
  });

  it('un contrato nuevo no marca fallo y se registra', async () => {
    api.registrar.mockResolvedValue({ id: 'c-2' });
    const formulario = usarFormularioDeContrato(null);
    await esperar();
    expect(formulario.fallo.value).toBe(false);
    await formulario.guardar();
    expect(api.registrar).toHaveBeenCalledTimes(1);
  });
});
