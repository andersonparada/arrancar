import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { confirmarElMesCerrado } from './confirmar-mes-cerrado';

beforeEach(() => setActivePinia(createPinia()));

describe('confirmar un registro de un mes ya cerrado', () => {
  it('con el mes abierto no pregunta nada', async () => {
    const confirmar = vi.spyOn(usarAvisos(), 'confirmar');

    expect(await confirmarElMesCerrado(undefined)).toBe(true);
    expect(confirmar).not.toHaveBeenCalled();
  });

  it('con el mes cerrado deja revisar la fecha o registrar de todos modos', async () => {
    const confirmar = vi.spyOn(usarAvisos(), 'confirmar').mockResolvedValue(false);

    expect(await confirmarElMesCerrado('Diciembre de 2026 ya está cerrado.')).toBe(false);
    expect(confirmar).toHaveBeenCalledWith(
      expect.objectContaining({ textoConfirmar: 'Registrar de todos modos', textoCancelar: 'Revisar la fecha' }),
    );
  });
});
