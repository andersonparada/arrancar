import { describe, expect, it } from 'vitest';
import { ENTRADAS_DE_SIN_CARTERA, RUTAS_DE_SIN_CARTERA } from '../../sin-cartera-del-modulo';

describe('la bandeja sin Libro de ventas', () => {
  it('ni la ruta ni el menú se ofrecen: no habría nada que ingresar', () => {
    expect(RUTAS_DE_SIN_CARTERA[0]!.meta!.requiereModulo).toBe('libro-de-ventas');
    expect(ENTRADAS_DE_SIN_CARTERA[0]!.requiereModulo).toBe('libro-de-ventas');
  });
});
