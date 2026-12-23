import { describe, expect, it } from 'vitest';
import { separarAvisosDeRenta } from './avisos-de-la-renta';

describe('separarAvisosDeRenta', () => {
  it('aparta la cuenta y lo repartido por área de los avisos pasajeros', () => {
    const { cuenta, pasajeros } = separarAvisosDeRenta([
      { codigo: 'cuenta_de_la_renta', mensaje: 'a' },
      { codigo: 'fecha_movida_a_periodo_abierto', mensaje: 'b' },
      { codigo: 'cosecha_repartida_por_area', mensaje: 'c' },
    ]);
    expect(cuenta.map(({ mensaje }) => mensaje)).toEqual(['a', 'c']);
    expect(pasajeros.map(({ mensaje }) => mensaje)).toEqual(['b']);
  });
});
