import { describe, expect, it } from 'vitest';
import {
  consultaDeDescartadas,
  errorDeFechas,
  hayFiltros,
  opcionesDeProveedores,
  paginaALaQueVolver,
  sinFiltros,
} from './filtros-de-descartadas';

const respuesta = (lineas: number, total: number, pagina: number) => ({
  lineas: Array.from({ length: lineas }) as never[],
  total,
  pagina,
  porPagina: 50,
  proveedores: [],
});

describe('filtros de «Descartadas»', () => {
  it('manda solo lo escrito', () => {
    expect(consultaDeDescartadas(sinFiltros(), 2)).toEqual({ pagina: 2 });
    expect(consultaDeDescartadas({ desde: '2026-01-01', hasta: '', proveedorId: 'p' }, 1)).toEqual({
      desde: '2026-01-01',
      proveedorId: 'p',
      pagina: 1,
    });
    expect(hayFiltros(sinFiltros())).toBe(false);
  });

  it('rechaza las fechas al revés', () => {
    expect(errorDeFechas({ ...sinFiltros(), desde: '2026-02-01', hasta: '2026-01-01' })).toBeDefined();
    expect(errorDeFechas({ ...sinFiltros(), desde: '2026-02-01' })).toBeUndefined();
  });

  it('si la página quedó vacía vuelve a la última que existe', () => {
    expect(paginaALaQueVolver(respuesta(0, 50, 2))).toBe(1);
    expect(paginaALaQueVolver(respuesta(1, 51, 2))).toBeNull();
    expect(paginaALaQueVolver(respuesta(0, 0, 1))).toBeNull();
  });

  it('ordena los proveedores por nombre, con «Todos» primero', () => {
    const opciones = opcionesDeProveedores([
      { id: '2', nombre: 'Zeta' },
      { id: '1', nombre: 'Árbol' },
    ]);

    expect(opciones.map(({ texto }) => texto)).toEqual(['Todos los proveedores', 'Árbol', 'Zeta']);
  });
});
