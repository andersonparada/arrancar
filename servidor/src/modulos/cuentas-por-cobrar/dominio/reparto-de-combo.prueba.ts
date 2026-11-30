import { describe, expect, it } from 'vitest';
import { ComboSinReparto, enDiezmilesimas, repartirCombo } from './reparto-de-combo.js';

const componente = (precioEnCentavos: number, cantidad = '1') => ({
  precioEnCentavos,
  cantidadEnDiezmilesimas: enDiezmilesimas(cantidad),
});
const suma = (partes: number[]) => partes.reduce((total, parte) => total + parte, 0);

describe('repartir un combo', () => {
  it('reparte en proporción a lo que vale cada componente', () => {
    expect(repartirCombo(2000, [componente(1500), componente(500)])).toEqual([1500, 500]);
  });

  it('el residuo va al componente de mayor valor', () => {
    const partes = repartirCombo(1000, [componente(100), componente(100), componente(100)]);

    expect(suma(partes)).toBe(1000);
    expect(partes).toEqual([334, 333, 333]);
  });

  it('con un residuo en un combo desigual lo recibe el más caro', () => {
    const partes = repartirCombo(1001, [componente(300), componente(700)]);

    expect(suma(partes)).toBe(1001);
    expect(partes[1]).toBeGreaterThan(partes[0]!);
  });

  it('pesa la cantidad de cada componente', () => {
    expect(repartirCombo(3000, [componente(1000, '2'), componente(1000, '1')])).toEqual([2000, 1000]);
  });

  it('da al menos un centavo a cada componente, aunque valga muy poco', () => {
    const partes = repartirCombo(100, [componente(1_000_000), componente(1)]);

    expect(partes[1]).toBeGreaterThanOrEqual(1);
    expect(suma(partes)).toBe(100);
  });

  it('se rechaza si el total no alcanza para un centavo por componente', () => {
    expect(() => repartirCombo(2, [componente(100), componente(100), componente(100)])).toThrow(ComboSinReparto);
  });

  it('la suma es siempre el total, con muchos componentes y cantidades con decimales', () => {
    const componentes = [componente(333, '0.3333'), componente(777, '2.5'), componente(1, '10'), componente(9999)];

    expect(suma(repartirCombo(12345, componentes))).toBe(12345);
  });

  it('convierte cantidades a diezmilésimas sin punto flotante', () => {
    expect(enDiezmilesimas('1.5')).toBe(15000);
    expect(enDiezmilesimas('0.0001')).toBe(1);
    expect(enDiezmilesimas('12')).toBe(120000);
  });
});
