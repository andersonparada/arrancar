import { describe, expect, it } from 'vitest';
import { anticipoDelSaldo, exigirSinDatosDeAnticipo } from './anticipo-del-saldo-inicial.js';

const servicio = { anticipoDe: 'servicio' as const, fechaPactadaDePrestacion: '2025-12-20' };

describe('el anticipo de un saldo a favor inicial', () => {
  it('«ninguno» o sin decir no es un anticipo', () => {
    expect(anticipoDelSaldo({ anticipoDe: 'ninguno' }, 'cobro')).toBeNull();
    expect(anticipoDelSaldo({}, 'cobro')).toBeNull();
  });

  it('un servicio lleva su fecha pactada y, si hubo, su recibo completo', () => {
    expect(anticipoDelSaldo(servicio, 'pago_de_control')).toMatchObject({
      naturaleza: 'servicio',
      fechaPactadaDePrestacion: '2025-12-20',
      dte: null,
    });
    expect(() => anticipoDelSaldo({ anticipoDe: 'servicio' }, 'cobro')).toThrow('lleva la fecha');
    expect(() => anticipoDelSaldo({ ...servicio, numeroDelAnticipo: '1' }, 'cobro')).toThrow('los tres o ninguno');
  });

  it('un bien no lleva fecha pactada ni recibo, y no se rechaza aunque la empresa exija factura', () => {
    expect(anticipoDelSaldo({ anticipoDe: 'bien' }, 'cobro')).toMatchObject({ naturaleza: 'bien' });
    expect(() => anticipoDelSaldo({ ...servicio, anticipoDe: 'bien' }, 'cobro')).toThrow('solo de un anticipo');
  });

  it('un documento no dice si es un anticipo', () => {
    expect(() => exigirSinDatosDeAnticipo({ anticipoDe: 'ninguno' })).toThrow('Solo un saldo a favor');
    expect(() => exigirSinDatosDeAnticipo({})).not.toThrow();
  });
});
