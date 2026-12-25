import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiDiasDeCuadrilla } from '../../servicios/dias-de-cuadrilla.api';
import type { PorAtender } from '../../servicios/dias-de-cuadrilla.tipos';
import { usarRecargoEnGrupo } from './usar-recargo-en-grupo';

const persona = (nombre: string) => ({ nombre, revisionId: nombre }) as PorAtender;
const grupo = {
  diaId: 'd',
  cuadrilla: 'La uno',
  fecha: '2026-12-25',
  pendientes: ['ana', 'berta', 'cira'].map(persona),
};

/** El servidor rechaza a Berta. */
const servidor = () =>
  vi.spyOn(apiDiasDeCuadrilla, 'atender').mockImplementation(async (revisionId) => {
    if (revisionId === 'berta') throw new Error('No tiene jornal.');
    return { diaId: 'd', version: 2, avisos: [{ codigo: 'aviso', mensaje: 'Calcule de nuevo.' }], labores: [] };
  });

describe('pagar con recargo a varias personas', () => {
  afterEach(() => vi.restoreAllMocks());

  it('las atiende en fila, sigue tras un rechazo y recarga una sola vez', async () => {
    const atender = servidor();
    const recargar = vi.fn(async () => undefined);
    const ventana = usarRecargoEnGrupo(() => true, recargar);
    ventana.abrir(grupo);

    await ventana.guardar();

    expect(atender).toHaveBeenCalledTimes(3);
    expect(atender.mock.calls[0]![1]).toEqual({
      atencion: 'pagada_con_recargo',
      motivo: 'Trabajó en día de descanso o asueto.',
    });
    expect(ventana.resultado.value).toEqual({
      listas: 2,
      rechazados: [{ nombre: 'berta', mensaje: 'No tiene jornal.' }],
      avisos: ['ana, cira: Calcule de nuevo.'],
      recalcular: true,
    });
    expect(recargar).toHaveBeenCalledTimes(1);
  });

  it('si recargar falla, la ventana se puede cerrar', async () => {
    servidor();
    const ventana = usarRecargoEnGrupo(
      () => false,
      async () => {
        throw new Error('sin red');
      },
    );
    ventana.abrir(grupo);

    await expect(ventana.guardar()).rejects.toThrow('sin red');
    ventana.cerrar();

    expect(ventana.edicion.value).toBeNull();
  });

  it('a quien se quita de la lista no se le paga', async () => {
    const atender = servidor();
    const ventana = usarRecargoEnGrupo(
      () => false,
      async () => undefined,
    );
    ventana.abrir(grupo);
    ventana.edicion.value!.elegidas = ['ana'];

    await ventana.guardar();

    expect(atender.mock.calls.map(([id]) => id)).toEqual(['ana']);
    ventana.abrir(grupo);
    ventana.edicion.value!.elegidas = [];
    expect(ventana.falta.value).toBe('Marque al menos una persona.');
  });
});
