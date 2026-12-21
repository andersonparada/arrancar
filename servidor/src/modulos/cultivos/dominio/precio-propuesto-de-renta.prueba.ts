import { describe, expect, it } from 'vitest';
import { precioPropuestoDeRenta, type CosechaParaPrecio } from './precio-propuesto-de-renta.js';

const cosecha = (cambios: Partial<CosechaParaPrecio> = {}): CosechaParaPrecio => ({
  articuloId: 'a1',
  fecha: '2026-11-10',
  cantidadEnDiezmilesimas: 100_0000,
  valorDeReferenciaCentavos: 125_000,
  ...cambios,
});
const base = {
  articuloId: 'a1',
  fechaDelUltimoDevengo: '2026-08-01',
  valorDeCatalogo: '100.000000',
  ultimoValorUnitario: '90.000000',
};

describe('precio propuesto de la renta', () => {
  it('toma el precio por unidad de la cosecha más reciente, si es posterior al último devengo', () => {
    const cosechas = [cosecha({ fecha: '2026-10-01', valorDeReferenciaCentavos: 100_000 }), cosecha()];
    expect(precioPropuestoDeRenta(cosechas, base)).toEqual({ valor: '12.500000', origen: 'cosecha_reciente' });
  });

  it('con una cosecha más vieja que el último devengo usa el precio de referencia', () => {
    expect(precioPropuestoDeRenta([cosecha({ fecha: '2026-07-01' })], base)).toEqual({
      valor: '100.000000',
      origen: 'referencia',
    });
  });

  it('ignora cosechas de otro artículo y las que no copiaron precio', () => {
    const cosechas = [cosecha({ articuloId: 'a2' }), cosecha({ valorDeReferenciaCentavos: null })];
    expect(precioPropuestoDeRenta(cosechas, base)?.origen).toBe('referencia');
  });

  it('sin catálogo cae al último devengo, y sin nada no propone', () => {
    const sinCatalogo = { ...base, valorDeCatalogo: null };
    expect(precioPropuestoDeRenta([], sinCatalogo)).toEqual({ valor: '90.000000', origen: 'ultimo_devengo' });
    expect(precioPropuestoDeRenta([], { ...sinCatalogo, ultimoValorUnitario: null })).toBeNull();
  });

  it('sin devengos cualquier cosecha con precio sirve', () => {
    const sinDevengo = { ...base, fechaDelUltimoDevengo: null };
    expect(precioPropuestoDeRenta([cosecha({ fecha: '2026-01-01' })], sinDevengo)?.origen).toBe('cosecha_reciente');
  });
});
