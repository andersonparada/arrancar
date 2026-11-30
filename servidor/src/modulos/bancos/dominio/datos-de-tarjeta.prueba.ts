import { describe, expect, it } from 'vitest';
import {
  datosDeTarjetaValidos,
  exigirQueNoSeaElNumeroDeTarjeta,
  pasaLuhn,
  SIN_DATOS_DE_TARJETA,
} from './datos-de-tarjeta.js';
import { NumeroDeTarjetaCompleto, TarjetaInvalida } from './errores-de-tarjeta.js';

describe('prueba de Luhn', () => {
  it('acepta números de tarjeta de prueba conocidos', () => {
    expect(pasaLuhn('4111111111111111')).toBe(true);
    expect(pasaLuhn('5500005555555559')).toBe(true);
    expect(pasaLuhn('378282246310005')).toBe(true);
  });

  it('rechaza un dígito cambiado', () => {
    expect(pasaLuhn('4111111111111112')).toBe(false);
  });
});

describe('el número de cuenta de una tarjeta', () => {
  it('rechaza el número completo, con espacios o guiones', () => {
    expect(() => exigirQueNoSeaElNumeroDeTarjeta('4111111111111111')).toThrow(NumeroDeTarjetaCompleto);
    expect(() => exigirQueNoSeaElNumeroDeTarjeta('4111 1111 1111 1111')).toThrow(NumeroDeTarjetaCompleto);
    expect(() => exigirQueNoSeaElNumeroDeTarjeta('4111-1111-1111-1111')).toThrow(NumeroDeTarjetaCompleto);
  });

  it('acepta un número de cuenta de contrato, aunque tenga 13 a 19 dígitos que no pasan Luhn', () => {
    expect(() => exigirQueNoSeaElNumeroDeTarjeta('4111111111111112')).not.toThrow();
  });

  it('acepta un número corto o con letras', () => {
    expect(() => exigirQueNoSeaElNumeroDeTarjeta('0012345678')).not.toThrow();
    expect(() => exigirQueNoSeaElNumeroDeTarjeta('TC-4111111111111111')).not.toThrow();
  });

  it('con 12 o 20 dígitos que pasan Luhn no lo toma por tarjeta', () => {
    expect(() => exigirQueNoSeaElNumeroDeTarjeta('411111111116')).not.toThrow();
    expect(() => exigirQueNoSeaElNumeroDeTarjeta('41111111111111111115')).not.toThrow();
  });
});

describe('los datos de una tarjeta de crédito', () => {
  it('exigen los últimos 4 dígitos', () => {
    expect(() => datosDeTarjetaValidos('tarjeta_de_credito', {})).toThrow(TarjetaInvalida);
    expect(() => datosDeTarjetaValidos('tarjeta_de_credito', { ultimos4: '12a4' })).toThrow(TarjetaInvalida);
  });

  it('guardan el límite, el corte y los días para pagar', () => {
    const datos = datosDeTarjetaValidos('tarjeta_de_credito', {
      ultimos4: '1234',
      limiteDeCredito: '15000.00',
      diaDeCorte: 25,
      diasParaPagar: 20,
    });

    expect(datos).toEqual({
      ultimos4: '1234',
      limiteDeCredito: '15000.00',
      diaDeCorte: 25,
      diasParaPagar: 20,
      tarjetaPrincipalId: null,
    });
  });

  it('rechazan un límite sin valor, un corte fuera de 1 a 31 y más de 60 días para pagar', () => {
    const base = { ultimos4: '1234' };

    expect(() => datosDeTarjetaValidos('tarjeta_de_credito', { ...base, limiteDeCredito: '0.00' })).toThrow(
      TarjetaInvalida,
    );
    expect(() => datosDeTarjetaValidos('tarjeta_de_credito', { ...base, diaDeCorte: 32 })).toThrow(TarjetaInvalida);
    expect(() => datosDeTarjetaValidos('tarjeta_de_credito', { ...base, diaDeCorte: 0 })).toThrow(TarjetaInvalida);
    expect(() => datosDeTarjetaValidos('tarjeta_de_credito', { ...base, diasParaPagar: 61 })).toThrow(TarjetaInvalida);
  });

  it('en otro tipo de cuenta no puede venir ninguno', () => {
    expect(datosDeTarjetaValidos('monetaria', { ultimos4: null })).toEqual(SIN_DATOS_DE_TARJETA);
    expect(() => datosDeTarjetaValidos('ahorro', { ultimos4: '1234' })).toThrow(TarjetaInvalida);
    expect(() => datosDeTarjetaValidos('monetaria', { limiteDeCredito: '100.00' })).toThrow(TarjetaInvalida);
  });
});
