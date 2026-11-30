import { describe, expect, it } from 'vitest';
import { cuentaDeReporte } from '../../pruebas/dobles-de-reportes.js';
import type { CuentaDelBalance } from './balance-de-comprobacion.js';
import { exigirRangoValido, RangoDeFechasInvalido } from './errores-de-reportes.js';
import { compararCodigos, cuentasDeDetalleSegun } from './seleccion-de-cuentas.js';

const cuenta = (id: string, codigo: string, cambios: Partial<CuentaDelBalance> = {}) =>
  cuentaDeReporte(id, codigo, { nivel: codigo.split('.').length, ...cambios });

const CUENTAS = [
  cuenta('a', '1', { esDeDetalle: false }),
  cuenta('b', '1.2', { padreId: 'a', esDeDetalle: false }),
  cuenta('c', '1.2.01', { padreId: 'b' }),
  cuenta('d', '1.10', { padreId: 'a' }),
  cuenta('e', '2'),
];

const codigos = (cuentas: CuentaDelBalance[]) => cuentas.map(({ codigo }) => codigo);

describe('cuentasDeDetalleSegun', () => {
  it('sin filtro trae todas las de detalle, con los números en orden natural', () => {
    expect(codigos(cuentasDeDetalleSegun(CUENTAS, {}))).toEqual(['1.2.01', '1.10', '2']);
  });

  it('una cuenta de arriba trae las de detalle que cuelgan de ella', () => {
    expect(codigos(cuentasDeDetalleSegun(CUENTAS, { cuentaId: 'b' }))).toEqual(['1.2.01']);
    expect(codigos(cuentasDeDetalleSegun(CUENTAS, { cuentaId: 'a' }))).toEqual(['1.2.01', '1.10']);
  });

  it('el rango de códigos incluye lo que cuelga del código final', () => {
    expect(codigos(cuentasDeDetalleSegun(CUENTAS, { codigoDesde: '1.2', codigoHasta: '1.2' }))).toEqual(['1.2.01']);
    expect(codigos(cuentasDeDetalleSegun(CUENTAS, { codigoDesde: '1.3' }))).toEqual(['1.10', '2']);
  });
});

describe('compararCodigos', () => {
  it('1.2 va antes que 1.10', () => {
    expect(compararCodigos('1.2', '1.10')).toBeLessThan(0);
  });
});

describe('exigirRangoValido', () => {
  it('rechaza una fecha inicial posterior a la final', () => {
    expect(() => exigirRangoValido('2026-02-01', '2026-01-31')).toThrow(RangoDeFechasInvalido);
    expect(() => exigirRangoValido('2026-01-31', '2026-01-31')).not.toThrow();
  });
});
