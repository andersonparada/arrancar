import { describe, expect, it } from 'vitest';
import type { DatosParaAnularRecibo } from '../../servicios/tipos-de-pagos-en-caja';
import { efectoDeAnular, razonParaNoAnular } from './anulacion-de-recibo';

const datos = (cambios: Partial<DatosParaAnularRecibo> = {}): DatosParaAnularRecibo => ({
  cajaId: 'c',
  monto: '10.00',
  turnoCerrado: false,
  turnoAbiertoId: null,
  responsable: null,
  salidas: [],
  impedimento: null,
  ...cambios,
});

describe('anular un recibo', () => {
  it('dice por qué no se puede', () => {
    expect(razonParaNoAnular(datos(), false)).toBeNull();
    expect(razonParaNoAnular(datos({ impedimento: 'de_una_venta' }), true)).toContain('anule la venta');
    expect(razonParaNoAnular(datos({ turnoCerrado: true }), false)).toContain('permiso especial');
    expect(razonParaNoAnular(datos({ turnoCerrado: true }), true)).toContain('abra un turno');
    expect(razonParaNoAnular(datos({ turnoCerrado: true, turnoAbiertoId: 't' }), true)).toBeNull();
  });

  it('de un cheque rechazado lo dice y no habla de anulado', () => {
    const razon = razonParaNoAnular(datos({ impedimento: 'cheque_rechazado' }), true);
    expect(razon).toContain('rechazado');
    expect(razon).not.toContain('anulado');
  });

  it('resume lo que va a pasar', () => {
    expect(efectoDeAnular(datos(), { recibos: 2, monto: 'Q10.00' })).toContain('los 2 recibos');
    expect(efectoDeAnular(datos({ turnoCerrado: true }), { recibos: 1, monto: 'Q10.00' })).toContain('devolución');
  });
});
