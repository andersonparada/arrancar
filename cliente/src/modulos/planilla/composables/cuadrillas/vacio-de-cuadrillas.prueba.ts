import { describe, expect, it } from 'vitest';
import { vacioDeCuadrillas, veTodasLasCuadrillas } from './vacio-de-cuadrillas';

describe('vacioDeCuadrillas', () => {
  it('a quien ve todo, que todavía no hay', () => {
    expect(vacioDeCuadrillas(true, 'Créela.')).toEqual({
      titulo: 'Todavía no hay cuadrillas',
      descripcion: 'Créela.',
      pedirA: 'cuenta',
    });
  });

  it('a quien no ve todo, que puede faltarle la asignación', () => {
    const vacio = vacioDeCuadrillas(false, 'Créela.');

    expect(vacio.titulo).toBe('No ve ninguna cuadrilla');
    expect(vacio.descripcion).toContain('no tenga asignada su localidad');
    expect(vacio.pedirA).toBeUndefined();
  });
});

describe('veTodasLasCuadrillas', () => {
  it('pide ver todas las localidades y todos los grupos de pago', () => {
    expect(veTodasLasCuadrillas(() => true)).toBe(true);
    expect(veTodasLasCuadrillas((permiso) => permiso === 'empresas.localidades.ver-todas')).toBe(false);
  });
});
