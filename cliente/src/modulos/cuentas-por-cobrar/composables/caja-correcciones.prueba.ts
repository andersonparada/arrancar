import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ref } from 'vue';
import type { Movimiento, Turno } from '../servicios/tipos-de-caja';

const mocks = vi.hoisted(() => ({
  puedeConfirmar: false,
  turnos: [] as unknown[],
  rechazar: vi.fn(async () => ({})),
  error: vi.fn(),
  confirmar: vi.fn(async () => true),
}));

vi.mock('@/modulos/core/almacenes/sesion', () => ({
  usarSesion: () => ({ usuario: { id: 'yo' }, puede: () => mocks.puedeConfirmar }),
}));
vi.mock('@/modulos/core/almacenes/avisos', () => ({
  usarAvisos: () => ({ error: mocks.error, exito: vi.fn(), confirmar: mocks.confirmar }),
}));
vi.mock('@/modulos/core/utilidades/formato', () => ({ formatearMonto: (monto: string) => monto }));
vi.mock('../servicios/caja.api', () => ({
  apiCaja: { turnos: async () => mocks.turnos, rechazarMovimiento: mocks.rechazar },
}));

import { traerCatalogosConAviso } from './catalogos-con-aviso';
import { turnosDeDestino, usarTransito } from './usar-transito';
import type { DatosDeLaCaja } from './usar-datos-de-la-caja';

const turno = (id: string, cajaId: string, responsableId: string): Turno =>
  ({ id, cajaId, cajaNombre: cajaId, numero: 1, responsableId, responsable: 'x' }) as Turno;
const traslado = { id: 'm1', tipo: 'traslado', cajaId: 'A', numero: 1, monto: '10.00' } as Movimiento;
const datos = { recargar: vi.fn(async () => undefined) } as unknown as DatosDeLaCaja;

beforeEach(() => {
  vi.clearAllMocks();
  mocks.puedeConfirmar = false;
});

describe('destinos de un traslado', () => {
  it('ofrece solo los turnos de otras cajas que responde la persona', () => {
    const lista = [turno('1', 'A', 'yo'), turno('2', 'B', 'otro'), turno('3', 'C', 'yo')];
    expect(turnosDeDestino(lista, 'A', 'yo').map((t) => t.id)).toEqual(['3']);
  });
});

describe('rechazar un traslado', () => {
  it('sin permiso de confirmar envía el turno propio', async () => {
    mocks.turnos = [turno('mio', 'B', 'yo')];
    await usarTransito(datos).rechazar(traslado);
    expect(mocks.rechazar).toHaveBeenCalledWith('m1', 'mio');
  });

  it('sin turno propio explica qué hacer y no llama al servidor', async () => {
    mocks.turnos = [turno('ajeno', 'B', 'otro')];
    await usarTransito(datos).rechazar(traslado);
    expect(mocks.rechazar).not.toHaveBeenCalled();
    expect(mocks.error.mock.calls[0]![0]).toContain('turno abierto');
  });

  it('con permiso de confirmar no necesita turno', async () => {
    mocks.puedeConfirmar = true;
    await usarTransito(datos).rechazar(traslado);
    expect(mocks.rechazar).toHaveBeenCalledWith('m1', null);
  });
});

describe('catálogos que fallan', () => {
  it('guarda por qué faltan y avisa agregando lo que aún se puede hacer', async () => {
    const faltan = ref<string | null>(null);
    const falla = { catalogos: { faltan, traer: async () => Promise.reject(new Error('404')) } };
    expect(await traerCatalogosConAviso(falla as unknown as DatosDeLaCaja, 'Aviso propio')).toBe(false);
    expect(faltan.value).toContain('No se pudieron traer');
    expect(mocks.error).toHaveBeenCalledWith(`${faltan.value} Aviso propio`);
  });
});
