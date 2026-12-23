import { describe, expect, it } from 'vitest';
import {
  consultaDeDescartadas,
  errorDeFechas,
  hayFiltros,
  opcionesDeProveedores,
  paginaALaQueVolver,
  sinFiltros,
  textoDeCausa,
} from './filtros-de-descartadas';

const respuesta = (cambios: object) => ({ lineas: [], total: 0, pagina: 1, limite: 50, proveedores: [], ...cambios });

describe('filtros de lo descartado', () => {
  it('solo manda lo que se filtró', () => {
    expect(consultaDeDescartadas(sinFiltros(), 2)).toEqual({ pagina: 2, limite: 50 });
    expect(consultaDeDescartadas({ ...sinFiltros(), desde: '2026-01-01' }, 1)).toMatchObject({ desde: '2026-01-01' });
    expect(hayFiltros(sinFiltros())).toBe(false);
    expect(hayFiltros({ ...sinFiltros(), proveedorId: 'p' })).toBe(true);
  });

  it('avisa un rango al revés', () => {
    expect(errorDeFechas({ ...sinFiltros(), desde: '2026-02-01', hasta: '2026-01-01' })).toContain('anterior');
    expect(errorDeFechas({ ...sinFiltros(), desde: '2026-01-01', hasta: '2026-01-01' })).toBeUndefined();
  });

  it('si la página queda vacía pasa a la última que exista', () => {
    expect(paginaALaQueVolver(respuesta({ total: 50, pagina: 2 }))).toBe(1);
    expect(paginaALaQueVolver(respuesta({ total: 0, pagina: 3 }))).toBe(1);
    expect(paginaALaQueVolver(respuesta({ total: 0, pagina: 1 }))).toBeNull();
    expect(paginaALaQueVolver(respuesta({ lineas: [{}], total: 51, pagina: 2 }))).toBeNull();
  });

  it('los proveedores van por nombre, tras «Todos»', () => {
    const opciones = opcionesDeProveedores([
      { id: '2', nombre: 'Zeta' },
      { id: '1', nombre: 'Álamo' },
    ]);
    expect(opciones.map((o) => o.texto)).toEqual(['Todos los proveedores', 'Álamo', 'Zeta']);
  });

  it('la causa, o que falta', () => {
    expect(textoDeCausa({ causa: 'gasto', sinCausa: false })).toBe('Es un gasto');
    expect(textoDeCausa({ causa: null, sinCausa: true })).toContain('Sin causa');
    expect(textoDeCausa({ causa: null, sinCausa: false })).toBeNull();
  });
});
