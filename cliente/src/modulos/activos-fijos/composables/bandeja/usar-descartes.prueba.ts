import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiBandeja } from '../../servicios/bandeja.api';
import { linea } from './datos-de-prueba.soporte';
import { usarDescartes } from './usar-descartes';

beforeEach(() => setActivePinia(createPinia()));

describe('devolver una línea descartada', () => {
  const mensajes = async (avisosDelServidor: string[]) => {
    vi.spyOn(apiBandeja, 'devolver').mockResolvedValue({ lineaId: 'l1', avisos: avisosDelServidor });
    const avisos = usarAvisos();

    await usarDescartes(async () => {}).devolver(linea());

    return avisos.avisos.map((aviso) => aviso.mensaje);
  };

  it('muestra los avisos del servidor después del éxito', async () => {
    expect(await mensajes(['Pida al contador que lo revise.'])).toEqual([
      expect.stringContaining('volvió a la bandeja'),
      'Pida al contador que lo revise.',
    ]);
  });

  it('sin avisos solo dice que volvió', async () => {
    expect(await mensajes([])).toEqual([expect.stringContaining('volvió a la bandeja')]);
  });
});
