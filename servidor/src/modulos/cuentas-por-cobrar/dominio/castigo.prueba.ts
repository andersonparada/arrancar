import { describe, expect, it } from 'vitest';
import { avisosDelCastigo, avisosDeLaRecuperacion } from './avisos-de-castigo.js';
import { claseDelCargo, exigirMontoDeRecuperacion, type Castigo, type Recuperacion } from './castigo.js';

describe('avisos según la clase del cargo (§24.8-G)', () => {
  it('lo fiscal dice qué pasa con el IVA y con el ISR de su régimen', () => {
    const aviso = avisosDelCastigo({ clase: 'formal', inscrita: true, regimenIsr: 'exento' });
    expect(aviso).toEqual([
      'El IVA de esta factura no se recupera; el castigo no toca el Libro de ventas.',
      'No tiene efecto fiscal en su régimen.',
    ]);
  });

  it('lo de control no se trata como deducible; sin inscripción es solo control', () => {
    const datos = { clase: 'control' as const, regimenIsr: 'utilidades' };
    expect(avisosDelCastigo({ ...datos, inscrita: true })[0]).toMatch(/no esté documentada y declarada/i);
    expect(avisosDelCastigo({ ...datos, inscrita: false })).toEqual(['Solo control.']);
    expect(avisosDeLaRecuperacion({ ...datos, inscrita: false })).toEqual(['Solo control.']);
  });

  it('la clase sale del origen del cargo', () => {
    expect(claseDelCargo({ origen: 'venta_de_control' })).toBe('control');
    expect(claseDelCargo({ origen: 'saldo_inicial' })).toBe('formal');
  });
});

describe('cuánto queda por recuperar', () => {
  it('no cuenta las recuperaciones anuladas', () => {
    const castigo = { montoCentavos: 1000 } as Castigo;
    const previas = [
      { montoCentavos: 600, estado: 'vigente' },
      { montoCentavos: 900, estado: 'anulado' },
    ] as Recuperacion[];
    expect(() => exigirMontoDeRecuperacion(castigo, 400, previas)).not.toThrow();
    expect(() => exigirMontoDeRecuperacion(castigo, 401, previas)).toThrow('solo quedan Q 4.00');
    expect(() => exigirMontoDeRecuperacion(castigo, 0, previas)).toThrow('mayor que cero');
  });
});
