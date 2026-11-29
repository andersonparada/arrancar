import { describe, expect, it } from 'vitest';
import type { Moneda } from '../servicios/monedas.api';
import { monedasConSerie, monedasElegibles, opcionesDeMoneda, simboloDeMoneda } from './opciones-de-moneda';

const moneda = (codigo: string, nombre: string, activa = true): Moneda => ({
  codigo,
  nombre,
  simbolo: codigo === 'GTQ' ? 'Q' : '$',
  decimales: 2,
  activa,
  codigoBanguat: null,
  letrasSingular: null,
  letrasPlural: null,
  descripcionBanguat: null,
  tieneSerieDelBanguat: false,
});

const catalogo = [
  moneda('USD', 'Dólar estadounidense'),
  moneda('MXN', 'Peso mexicano'),
  moneda('GTQ', 'Quetzal'),
  moneda('EUR', 'Euro', false),
  moneda('CAD', 'Dólar canadiense'),
];

describe('monedasElegibles', () => {
  it('deja las activas sin el quetzal, por nombre', () => {
    expect(monedasElegibles(catalogo).map((m) => m.codigo)).toEqual(['CAD', 'USD', 'MXN']);
  });
});

describe('opcionesDeMoneda', () => {
  it('ofrece el quetzal aunque el catálogo no haya llegado', () => {
    expect(opcionesDeMoneda([], true).map((o) => o.valor)).toEqual(['GTQ']);
  });

  it('ofrece el quetzal primero y luego las extranjeras', () => {
    const valores = opcionesDeMoneda(catalogo, true).map((o) => o.valor);
    expect(valores).toEqual(['GTQ', 'CAD', 'USD', 'MXN']);
  });
  it('con el módulo inactivo solo ofrece el quetzal', () => {
    expect(opcionesDeMoneda(catalogo, false).map((o) => o.valor)).toEqual(['GTQ']);
  });
  it('conserva la moneda que ya tiene el registro', () => {
    expect(opcionesDeMoneda(catalogo, false, 'EUR').map((o) => o.valor)).toEqual(['GTQ', 'EUR']);
  });
});

describe('simboloDeMoneda', () => {
  it('usa el del catálogo o el código', () => {
    expect(simboloDeMoneda(catalogo, 'USD')).toBe('$');
    expect(simboloDeMoneda(catalogo, 'JPY')).toBe('JPY');
  });
});

describe('monedasConSerie', () => {
  const conSerie = (codigo: string, activa: boolean, tieneSerieDelBanguat: boolean): Moneda => ({
    ...moneda(codigo, codigo, activa),
    tieneSerieDelBanguat,
  });
  it('ofrece las activas y las inactivas con serie, sin el quetzal', () => {
    const catalogo = [
      conSerie('GTQ', true, false),
      conSerie('USD', true, true),
      conSerie('EUR', false, true),
      conSerie('MXN', false, false),
    ];
    expect(monedasConSerie(catalogo).map((m) => m.codigo)).toEqual(['EUR', 'USD']);
  });
});
