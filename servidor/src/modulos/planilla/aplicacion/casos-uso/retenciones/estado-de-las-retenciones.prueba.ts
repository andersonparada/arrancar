import { describe, expect, it, vi } from 'vitest';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { estadoDeLasRetenciones, type DependenciasDelEstado } from './estado-de-las-retenciones.js';

describe('si no se sabe si las notas de Bancos se aprueban', () => {
  it('no se ofrece ni se paga nada: el fallo detiene la consulta', async () => {
    const dependencias = {
      lector: { leer: vi.fn().mockResolvedValue({ personas: [] }) },
      politicas: { frenaSiempreLosAlimentos: vi.fn().mockResolvedValue(false), permiteExcepcion: vi.fn() },
      aprobaciones: { encendidas: vi.fn().mockRejectedValue(new Error('Bancos no responde')) },
    } as unknown as DependenciasDelEstado;

    await expect(estadoDeLasRetenciones(dependencias, {} as Operador, { conEmbargos: true })).rejects.toThrow(
      'Bancos no responde',
    );
    expect(dependencias.politicas.permiteExcepcion).not.toHaveBeenCalled();
  });
});
