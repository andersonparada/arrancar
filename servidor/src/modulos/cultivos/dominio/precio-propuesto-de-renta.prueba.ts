import { describe, expect, it } from 'vitest';
import {
  devengoEsAntiguo,
  precioPropuestoDeRenta,
  ultimoDiaDelMes,
  type CosechaParaPrecio,
} from './precio-propuesto-de-renta.js';

const cosecha = (cambios: Partial<CosechaParaPrecio> = {}): CosechaParaPrecio => ({
  articuloId: 'a1',
  fecha: '2026-11-10',
  cantidadEnDiezmilesimas: 100_0000,
  valorDeReferenciaCentavos: 125_000,
  ...cambios,
});
/** Último devengo de agosto; se cierra el 30 de noviembre (91 días después del 31 de agosto: antiguo con 90). */
const base = {
  articuloId: 'a1',
  mesDelUltimoDevengo: '2026-08-01',
  valorDeCatalogo: '100.000000',
  ultimoValorUnitario: '90.000000',
  cierre: { fecha: '2026-11-30', dias: 90 },
};
const reciente = { ...base, cierre: { fecha: '2026-09-30', dias: 90 } };

describe('el último día del mes y la antigüedad del devengo', () => {
  it('cuenta desde el último día del mes del devengo', () => {
    expect(ultimoDiaDelMes('2026-02-01')).toBe('2026-02-28');
    expect(devengoEsAntiguo({ mes: '2026-08-01', fechaDelCierre: '2026-11-29', dias: 90 })).toBe(false);
    expect(devengoEsAntiguo({ mes: '2026-08-01', fechaDelCierre: '2026-11-30', dias: 90 })).toBe(true);
  });

  it('con 0 días o sin devengo no es antiguo', () => {
    expect(devengoEsAntiguo({ mes: '2026-01-01', fechaDelCierre: '2026-12-31', dias: 0 })).toBe(false);
    expect(devengoEsAntiguo({ mes: null, fechaDelCierre: '2026-12-31', dias: 90 })).toBe(false);
  });
});

describe('precio propuesto de la renta', () => {
  it('con un devengo reciente propone el precio del último devengo', () => {
    expect(precioPropuestoDeRenta([cosecha()], reciente)).toEqual({ valor: '90.000000', origen: 'ultimo_devengo' });
  });

  it('con un devengo antiguo propone el precio en finca de la cosecha más reciente de un mes posterior', () => {
    const cosechas = [cosecha({ fecha: '2026-10-01', valorDeReferenciaCentavos: 100_000 }), cosecha()];
    expect(precioPropuestoDeRenta(cosechas, base)).toEqual({ valor: '12.500000', origen: 'cosecha_reciente' });
  });

  it('una cosecha del mismo mes del devengo no cuenta como posterior', () => {
    const delMismoMes = cosecha({ fecha: '2026-08-31' });
    expect(precioPropuestoDeRenta([delMismoMes], base)).toEqual({ valor: '90.000000', origen: 'ultimo_devengo' });
  });

  it('con un devengo antiguo y sin cosecha posterior queda el del devengo; el de referencia va al final', () => {
    expect(precioPropuestoDeRenta([], base)?.origen).toBe('ultimo_devengo');
    expect(precioPropuestoDeRenta([], { ...base, ultimoValorUnitario: null })).toEqual({
      valor: '100.000000',
      origen: 'referencia',
    });
  });

  it('ignora cosechas de otro artículo y las que no copiaron precio', () => {
    const cosechas = [cosecha({ articuloId: 'a2' }), cosecha({ valorDeReferenciaCentavos: null })];
    expect(precioPropuestoDeRenta(cosechas, base)?.origen).toBe('ultimo_devengo');
  });

  it('sin nada no propone', () => {
    expect(precioPropuestoDeRenta([], { ...base, ultimoValorUnitario: null, valorDeCatalogo: null })).toBeNull();
  });

  it('sin devengos cualquier cosecha con precio sirve, y si no hay, el de referencia', () => {
    const sinDevengo = { ...base, mesDelUltimoDevengo: null, ultimoValorUnitario: null };
    expect(precioPropuestoDeRenta([cosecha({ fecha: '2026-01-01' })], sinDevengo)?.origen).toBe('cosecha_reciente');
    expect(precioPropuestoDeRenta([], sinDevengo)?.origen).toBe('referencia');
  });
});
