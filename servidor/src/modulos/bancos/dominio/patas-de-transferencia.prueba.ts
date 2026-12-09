import { describe, expect, it } from 'vitest';
import { TipoDeCambio } from '../../core/compartido/dominio/tipo-de-cambio.js';
import { MontoInvalido } from './errores.js';
import { MontoDestinoNoCoincide, MontoDestinoObligatorio } from './errores-de-moneda.js';
import {
  calcularPatas,
  desviacionEnPorcentaje,
  superaLaDesviacionPermitida,
  tipoRealDeducido,
  type PataDeReferencia,
} from './patas-de-transferencia.js';

const quetzales: PataDeReferencia = { moneda: 'GTQ', referencia: null };
const extranjera = (moneda: string, tipo: string): PataDeReferencia => ({
  moneda,
  referencia: { moneda, tipo: TipoDeCambio.crear(tipo), fechaDelTipo: '2026-01-15' },
});
const dolares = extranjera('USD', '7.5');
const euros = extranjera('EUR', '8.5');

describe('calcularPatas', () => {
  it('entre cuentas en quetzales no hay diferencial y lo que entra es lo que sale', () => {
    const patas = calcularPatas({ monto: '100.00', montoDestino: null, origen: quetzales, destino: quetzales });

    expect(patas.montoDestino).toBe('100.00');
    expect(patas.diferencialEnQuetzales).toBe('0.00');
    expect(patas.origen.montoEnQuetzales).toBe('100.00');
  });

  it('entre dos cuentas de la misma moneda extranjera las dos patas van al mismo tipo, sin diferencial', () => {
    const patas = calcularPatas({ monto: '100.00', montoDestino: '100.00', origen: dolares, destino: dolares });

    expect(patas.origen).toEqual(patas.destino);
    expect(patas.diferencialEnQuetzales).toBe('0.00');
  });

  it('de dólares a quetzales (venta de divisas) el diferencial es lo recibido menos el equivalente de lo que salió', () => {
    const patas = calcularPatas({ monto: '100.00', montoDestino: '760.00', origen: dolares, destino: quetzales });

    expect(patas.origen).toMatchObject({
      moneda: 'USD',
      montoEnQuetzales: '750.00',
      fechaDelTipoDeCambio: '2026-01-15',
    });
    expect(patas.destino).toMatchObject({ moneda: 'GTQ', tipoDeCambio: '1', montoEnQuetzales: '760.00' });
    expect(patas.diferencialEnQuetzales).toBe('10.00');
  });

  it('de quetzales a dólares (compra de divisas) el diferencial es negativo si costó más que la referencia', () => {
    const patas = calcularPatas({ monto: '760.00', montoDestino: '100.00', origen: quetzales, destino: dolares });

    expect(patas.destino.montoEnQuetzales).toBe('750.00');
    expect(patas.diferencialEnQuetzales).toBe('-10.00');
  });

  it('entre dos monedas extranjeras distintas el diferencial es la diferencia de los equivalentes', () => {
    const patas = calcularPatas({ monto: '100.00', montoDestino: '88.00', origen: dolares, destino: euros });

    expect(patas.origen.montoEnQuetzales).toBe('750.00');
    expect(patas.destino.montoEnQuetzales).toBe('748.00');
    expect(patas.diferencialEnQuetzales).toBe('-2.00');
  });

  it('con monedas distintas exige lo que entró y que sea positivo', () => {
    const entrada = { monto: '100.00', origen: dolares, destino: quetzales };

    expect(() => calcularPatas({ ...entrada, montoDestino: null })).toThrow(MontoDestinoObligatorio);
    expect(() => calcularPatas({ ...entrada, montoDestino: '0.00' })).toThrow(MontoInvalido);
  });

  it('con la misma moneda lo que entra debe ser igual a lo que sale', () => {
    const entrada = { monto: '100.00', origen: dolares, destino: dolares };

    expect(() => calcularPatas({ ...entrada, montoDestino: '99.00' })).toThrow(MontoDestinoNoCoincide);
  });
});

describe('la desviación contra la referencia', () => {
  const patasDe = (montoDestino: string) =>
    calcularPatas({ monto: '100.00', montoDestino, origen: dolares, destino: quetzales });

  it('hasta el 2 % no pide confirmación', () => {
    expect(superaLaDesviacionPermitida(patasDe('765.00'))).toBe(false);
    expect(superaLaDesviacionPermitida(patasDe('735.00'))).toBe(false);
  });

  it('más del 2 % sí la pide, y dice cuánto se alejó', () => {
    const patas = patasDe('700.00');

    expect(superaLaDesviacionPermitida(patas)).toBe(true);
    expect(desviacionEnPorcentaje(patas)).toBe('6.67');
  });

  it('deduce el tipo real cuando una pata es en quetzales', () => {
    expect(tipoRealDeducido(patasDe('760.00'), '100.00')).toBe('7.6');
    const compra = calcularPatas({ monto: '760.00', montoDestino: '100.00', origen: quetzales, destino: dolares });
    expect(tipoRealDeducido(compra, '760.00')).toBe('7.6');
  });

  it('no hay un solo tipo real entre dos monedas extranjeras', () => {
    const patas = calcularPatas({ monto: '100.00', montoDestino: '88.00', origen: dolares, destino: euros });

    expect(tipoRealDeducido(patas, '100.00')).toBeNull();
  });
});
