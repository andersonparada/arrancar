import { describe, expect, it } from 'vitest';
import type { Partida } from '../servicios/partidas.api';
import { accionesDePartida, nombreDePartida, periodoDePartida } from './estado-de-partida';

const partida = (propias: Partial<Partida>): Partida =>
  ({ estado: 'borrador', reversadaPorId: null, ...propias }) as Partida;
const con = (...permisos: string[]) => ({
  puede: (permiso: string) => permisos.some((p) => `contabilidad.partidas.${p}` === permiso),
  requiereAprobacion: false,
});

describe('acciones de una partida', () => {
  it('el borrador se edita, elimina y contabiliza si no se pide aprobación', () => {
    const acciones = accionesDePartida(partida({}), con('crear', 'contabilizar'));
    expect(acciones).toMatchObject({ editar: true, eliminar: true, respaldo: true, contabilizar: true, enviar: false });
  });

  it('con aprobación el borrador se envía y no se contabiliza directo', () => {
    const acciones = accionesDePartida(partida({}), { ...con('crear', 'contabilizar'), requiereAprobacion: true });
    expect(acciones).toMatchObject({ enviar: true, contabilizar: false });
  });

  it('sin permisos no se ofrece nada', () => {
    expect(Object.values(accionesDePartida(partida({}), con())).some(Boolean)).toBe(false);
  });

  it('la que está por aprobar solo se aprueba o devuelve con permiso, y ya no se edita', () => {
    const por = partida({ estado: 'por_aprobar' });
    expect(accionesDePartida(por, con('aprobar'))).toMatchObject({ aprobar: true, devolver: true, editar: false });
    expect(accionesDePartida(por, con('crear')).aprobar).toBe(false);
  });

  it('la contabilizada se anula o reversa solo si no tiene reversa', () => {
    const hecha = partida({ estado: 'contabilizada' });
    expect(accionesDePartida(hecha, con('anular', 'reversar'))).toMatchObject({ anular: true, reversar: true });
    const reversada = partida({ estado: 'contabilizada', reversadaPorId: 'x' });
    expect(accionesDePartida(reversada, con('anular', 'reversar'))).toMatchObject({ anular: false, reversar: false });
  });

  it('la anulada no ofrece acciones', () => {
    expect(Object.values(accionesDePartida(partida({ estado: 'anulada' }), con('crear', 'anular'))).some(Boolean)).toBe(
      false,
    );
  });
});

describe('la partida de cierre', () => {
  it('la de traslado tampoco se cambia a mano', () => {
    const hecha = partida({ tipo: 'traslado', estado: 'contabilizada' });
    const acciones = accionesDePartida(hecha, con('anular', 'reversar'));

    expect([acciones.anular, acciones.reversar]).toEqual([false, false]);
  });

  it('no se cambia a mano: del borrador solo se ofrece eliminarlo', () => {
    const acciones = accionesDePartida(partida({ tipo: 'cierre' }), con('crear', 'contabilizar'));
    expect(acciones).toMatchObject({ eliminar: true, editar: false, contabilizar: false, respaldo: false });
  });

  it('contabilizada no se anula ni se reversa', () => {
    const hecha = partida({ tipo: 'cierre', estado: 'contabilizada' });
    expect(Object.values(accionesDePartida(hecha, con('anular', 'reversar'))).some(Boolean)).toBe(false);
  });
});

describe('nombres', () => {
  it('nombra la partida por su número o por su estado', () => {
    expect(nombreDePartida({ numero: 12, anioDeNumero: 2026, estado: 'contabilizada' })).toBe('Partida 12/2026');
    expect(nombreDePartida({ numero: null, anioDeNumero: null, estado: 'borrador' })).toBe('Borrador de partida');
    expect(nombreDePartida({ numero: null, anioDeNumero: null, estado: 'por_aprobar' })).toBe('Partida por aprobar');
  });

  it('el mes 13 es el cierre del ejercicio', () => {
    expect(periodoDePartida({ ejercicio: 2026, mes: 13 })).toBe('Cierre 2026');
    expect(periodoDePartida({ ejercicio: 2026, mes: 5 })).toBe('5/2026');
  });
});
