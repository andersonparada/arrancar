import { describe, expect, it, vi } from 'vitest';

const pendientes = new Map<string, (valor: unknown) => void>();
const esperar = (clave: string) => new Promise((resolver) => pendientes.set(clave, resolver));

vi.mock('@/modulos/core/almacenes/avisos', () => ({ usarAvisos: () => ({ error: vi.fn(), exito: vi.fn() }) }));
vi.mock('@/modulos/core/almacenes/sesion', () => ({ usarSesion: () => ({ puede: () => true }) }));
vi.mock('../servicios/caja.api', () => ({
  apiCaja: {
    cajas: vi.fn(async () => []),
    turnos: vi.fn((filtro: { cajaId: string; estado: string }) => esperar(`${filtro.cajaId}:${filtro.estado}`)),
    resumen: vi.fn(async (turnoId: string) => ({ turnoId })),
    movimientos: vi.fn(async () => []),
    arqueos: vi.fn(async () => []),
  },
}));

const { usarDatosDeLaCaja } = await import('./usar-datos-de-la-caja');

describe('datos de la caja', () => {
  it('descarta la respuesta de una caja anterior si llega después de la actual', async () => {
    const datos = usarDatosDeLaCaja();
    const cargaA = datos.elegirCaja('A');
    const cargaB = datos.elegirCaja('B');
    pendientes.get('B:abierto')!([{ id: 'tB' }]);
    await cargaB;
    pendientes.get('A:abierto')!([{ id: 'tA' }]);
    await cargaA;
    expect(datos.cajaId.value).toBe('B');
    expect(datos.turno.value).toMatchObject({ id: 'tB' });
    expect(datos.resumen.value).toMatchObject({ turnoId: 'tB' });
    expect(datos.cargando.value).toBe(false);
  });

  it('conserva el turno y sus datos mientras recarga y no mezcla respuestas viejas', async () => {
    const datos = usarDatosDeLaCaja();
    const primera = datos.elegirCaja('C');
    pendientes.get('C:abierto')!([{ id: 'tC' }]);
    await primera;
    const vistos: unknown[] = [];
    const segunda = datos.recargar();
    vistos.push(datos.turno.value, datos.resumen.value);
    expect(datos.cargando.value).toBe(true);
    pendientes.get('C:abierto')!([{ id: 'tC2' }]);
    await segunda;
    expect(vistos[0]).toMatchObject({ id: 'tC' });
    expect(vistos[1]).toMatchObject({ turnoId: 'tC' });
    expect(datos.turno.value).toMatchObject({ id: 'tC2' });
  });

  it('al recargar sin turno abierto lo vacía, y al cambiar de caja vacía de inmediato', async () => {
    const datos = usarDatosDeLaCaja();
    const primera = datos.elegirCaja('D');
    pendientes.get('D:abierto')!([{ id: 'tD' }]);
    await primera;
    const otra = datos.elegirCaja('E');
    expect(datos.turno.value).toBeNull();
    expect(datos.resumen.value).toBeNull();
    pendientes.get('E:abierto')!([]);
    await vi.waitFor(() => expect(pendientes.has('E:cerrado')).toBe(true));
    pendientes.get('E:cerrado')!([]);
    await otra;
    expect(datos.turno.value).toBeNull();
  });
});
