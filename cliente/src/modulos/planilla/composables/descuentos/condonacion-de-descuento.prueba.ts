import { describe, expect, it } from 'vitest';
import type { Descuento } from '../../servicios/descuentos.tipos';
import {
  TRATAMIENTOS_POR_OMISION,
  advertenciasDeCondonacion,
  perdonaElSaldo,
  tratamientoDe,
} from './condonacion-de-descuento';

const descuento = (cambios: Partial<Descuento> = {}): Descuento =>
  ({ clase: 'anticipo', estado: 'vigente', saldo: '100.00', formaDePago: null, ...cambios }) as Descuento;

describe('condonación de un descuento', () => {
  it('la deuda por daños usa su propio tratamiento', () => {
    expect(tratamientoDe(descuento({ subtipoDeDeuda: 'danos' }), TRATAMIENTOS_POR_OMISION)).toBe('solo_avisar');
    expect(tratamientoDe(descuento(), TRATAMIENTOS_POR_OMISION)).toBe('ingreso_afecto_en_planilla');
  });

  it('terminar con saldo perdona; anular un anticipo que salió de Bancos o por pagar, no', () => {
    expect(perdonaElSaldo(descuento({ formaDePago: 'cheque' }), 'terminar')).toBe(true);
    expect(perdonaElSaldo(descuento({ formaDePago: 'cheque' }), 'anular')).toBe(false);
    expect(perdonaElSaldo(descuento({ estado: 'por_pagar' }), 'anular')).toBe(false);
    expect(perdonaElSaldo(descuento({ formaDePago: 'efectivo_sin_banco' }), 'anular')).toBe(true);
    expect(perdonaElSaldo(descuento({ clase: 'deuda_con_el_patrono' }), 'anular')).toBe(true);
    expect(perdonaElSaldo(descuento({ clase: 'embargo_comun' }), 'terminar')).toBe(false);
    expect(perdonaElSaldo(descuento({ saldo: '0.00' }), 'terminar')).toBe(false);
  });

  it('no pide incluir a mano lo que el sistema ya agrega', () => {
    const avisos = [{ codigo: 'condonacion_puede_ser_salario', detalle: 'inclúyalo' }];
    expect(advertenciasDeCondonacion(avisos, 'ingreso_afecto_en_planilla')[0]!.detalle).toContain(
      'No lo agregue a mano',
    );
    expect(advertenciasDeCondonacion(avisos, 'solo_avisar')).toEqual(avisos);
    expect(advertenciasDeCondonacion(undefined, 'solo_avisar')).toEqual([]);
  });
});
