import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { filtrosPorOmision } from './filtros-de-movimientos';
import { listaSinMovimientos } from './lista-sin-movimientos';

const sinFechas = { cuentaBancariaId: null, desde: '', hasta: '', conceptoId: null };

describe('la lista de notas o transferencias sin nada', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('con el mes en curso puesto no dice que no haya ninguna', () => {
    const vacia = listaSinMovimientos(filtrosPorOmision(null, new Date(2027, 0, 1)), 'notas');

    expect(vacia.porFechas).toBe(true);
    expect(vacia.titulo).toMatch(/^No hay notas entre el .*2027 y el .*2027$/);
    expect(vacia.descripcion).not.toContain('cuenta');
  });

  it('con una cuenta escogida también lo dice', () => {
    expect(listaSinMovimientos({ ...sinFechas, cuentaBancariaId: 'c' }, 'transferencias')).toMatchObject({
      titulo: 'No hay transferencias de esa cuenta',
      porFechas: false,
    });
  });

  it('con cuenta y fechas puestas puede haberlas de otra cuenta', () => {
    const filtros = { ...sinFechas, desde: '2027-01-01', cuentaBancariaId: 'c' };

    expect(listaSinMovimientos(filtros, 'notas').descripcion).toContain('de otras fechas o de otra cuenta.');
  });

  it('sin filtros, todavía no hay', () => {
    expect(listaSinMovimientos(sinFechas, 'notas')).toEqual({ titulo: 'Todavía no hay notas', porFechas: false });
  });
});
