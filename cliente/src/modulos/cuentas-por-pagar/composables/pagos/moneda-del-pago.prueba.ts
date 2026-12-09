import { beforeEach, describe, expect, it } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { detallesDeMonedaDelPago } from './detalles-de-pago';
import {
  casoDeMoneda,
  cuentaSirveParaLaDeuda,
  equivalenteDelPago,
  errorDelTipoAcordado,
  monedaExtranjeraDelPago,
  pideTipoAcordado,
} from './moneda-del-pago';
import { delaMoneda, monedaParaMarcarTodo } from '../contrasenas/edicion-de-contrasena';

beforeEach(() => setActivePinia(createPinia()));

describe('casos de moneda del pago', () => {
  it('distingue la misma moneda, la deuda extranjera y la cuenta extranjera', () => {
    expect(casoDeMoneda('GTQ', 'GTQ')).toBe('misma');
    expect(casoDeMoneda('USD', 'USD')).toBe('misma');
    expect(casoDeMoneda('USD', 'GTQ')).toBe('deuda_extranjera');
    expect(casoDeMoneda('GTQ', 'USD')).toBe('cuenta_extranjera');
  });

  it('no cruza dos monedas extranjeras distintas ni decide sin deuda o sin cuenta', () => {
    expect(casoDeMoneda('USD', 'EUR')).toBeNull();
    expect(casoDeMoneda(null, 'GTQ')).toBeNull();
    expect(casoDeMoneda('USD', null)).toBeNull();
  });

  it('las cuentas que sirven son las de la misma moneda o las que cruzan con el quetzal', () => {
    expect(cuentaSirveParaLaDeuda('USD', 'EUR')).toBe(false);
    expect(cuentaSirveParaLaDeuda('USD', 'GTQ')).toBe(true);
    expect(cuentaSirveParaLaDeuda('GTQ', 'EUR')).toBe(true);
    expect(cuentaSirveParaLaDeuda(null, 'EUR')).toBe(true);
  });

  it('el tipo se acuerda solo cuando se cruzan monedas, y la extranjera es la que lo pide', () => {
    expect(pideTipoAcordado('misma')).toBe(false);
    expect(pideTipoAcordado('deuda_extranjera')).toBe(true);
    expect(monedaExtranjeraDelPago('GTQ', 'USD')).toBe('USD');
    expect(monedaExtranjeraDelPago('GTQ', 'GTQ')).toBeNull();
  });
});

describe('tipo acordado y equivalente', () => {
  it('pide el tipo y dice cómo escribirlo; con la misma moneda no pide nada', () => {
    expect(errorDelTipoAcordado('deuda_extranjera', '')).toMatch(/7\.65/);
    expect(errorDelTipoAcordado('deuda_extranjera', '7.65')).toBeNull();
    expect(errorDelTipoAcordado('misma', '')).toBeNull();
  });

  it('muestra lo que equivale el pago al tipo acordado', () => {
    expect(equivalenteDelPago(100000, { caso: 'deuda_extranjera', tipo: '7.5', monedaDeLaCuenta: 'GTQ' })).toMatch(
      /Q\s?7,500\.00/,
    );
    expect(equivalenteDelPago(750000, { caso: 'cuenta_extranjera', tipo: '7.5', monedaDeLaCuenta: 'USD' })).toMatch(
      /1,000\.00/,
    );
    expect(equivalenteDelPago(100000, { caso: 'misma', tipo: '7.5', monedaDeLaCuenta: 'GTQ' })).toBeNull();
    expect(equivalenteDelPago(0, { caso: 'deuda_extranjera', tipo: '7.5', monedaDeLaCuenta: 'GTQ' })).toBeNull();
  });
});

describe('detalles de moneda del pago', () => {
  const base = {
    monedaDeLosCargos: 'USD',
    moneda: 'GTQ',
    montoPagado: '7650.00',
    tipoDeCambio: '7.65',
    tipoDeReferencia: '7.70',
    montoEnQuetzales: '7650.00',
  };

  it('en quetzales no agrega nada', () => {
    expect(detallesDeMonedaDelPago({ ...base, monedaDeLosCargos: 'GTQ' })).toEqual([]);
  });

  it('con otra moneda dice lo que salió de la cuenta, el tipo con su referencia y lo liquidado', () => {
    const detalles = detallesDeMonedaDelPago(base);
    expect(detalles.map(({ etiqueta }) => etiqueta)).toEqual([
      'Salió de la cuenta',
      'Tipo de cambio',
      'Liquidado en quetzales',
    ]);
    expect(detalles[1]?.valor).toMatch(/referencia del día/);
  });
});

describe('una contraseña es de una sola moneda', () => {
  const docs = [
    { documentoId: 'a', moneda: 'USD' },
    { documentoId: 'b', moneda: 'GTQ' },
  ];

  it('con una moneda que rige solo entran los documentos de ella', () => {
    expect(delaMoneda(docs, 'USD').map((d) => d.documentoId)).toEqual(['a']);
    expect(delaMoneda(docs, null)).toHaveLength(2);
  });

  it('al marcar todas sin nada marcado rige la del primer cargo ofrecido', () => {
    const disponibles = { cargos: [{ moneda: 'GTQ' }], notas: [] } as never;
    expect(monedaParaMarcarTodo(null, disponibles)).toBe('GTQ');
    expect(monedaParaMarcarTodo('USD', disponibles)).toBe('USD');
  });
});
