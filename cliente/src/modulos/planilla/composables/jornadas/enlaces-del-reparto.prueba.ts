import { describe, expect, it } from 'vitest';
import { enlacesDelReparto, puedeIrARepartir } from './enlaces-del-reparto';

const con =
  (...permisos: string[]) =>
  (permiso: string) =>
    permisos.includes(permiso);

describe('los enlaces de las pantallas de jornadas', () => {
  it('sin los permisos del destino no sale ninguno', () => {
    const puede = con('planilla.jornadas-de-cuadrilla.repartir', 'planilla.jornadas-de-cuadrilla.crear');
    expect(enlacesDelReparto(puede)).toEqual({
      corregirJornada: false,
      fichaDelTrabajador: false,
      editarCuadrilla: false,
    });
    expect(puedeIrARepartir(puede)).toBe(false);
  });

  it('cada uno sale con su permiso', () => {
    const puede = con(
      'planilla.jornadas-de-cuadrilla.ver',
      'planilla.jornadas-de-cuadrilla.repartir',
      'planilla.jornadas-de-cuadrilla.crear',
      'planilla.jornadas-de-cuadrilla.anular',
      'planilla.trabajadores.ver',
      'planilla.cuadrillas.editar',
    );
    expect(Object.values(enlacesDelReparto(puede))).toEqual([true, true, true]);
    expect(puedeIrARepartir(puede)).toBe(true);
  });
});
