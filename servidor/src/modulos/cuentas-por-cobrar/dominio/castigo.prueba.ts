import { describe, expect, it } from 'vitest';
import { avisosDelCastigo, avisosDeLaRecuperacion } from './avisos-de-castigo.js';
import { claseDelCargo, exigirMontoDeRecuperacion, type Castigo, type Recuperacion } from './castigo.js';

describe('avisos según la clase del cargo (§24.8-G)', () => {
  const formal = { clase: 'formal' as const, tipo: 'factura', inscrita: true, libroDeComprasActivo: true };
  const SIN_VUELTA = 'El castigo no cambia el Libro de ventas ni devuelve el impuesto ya declarado por esta factura.';
  const SIN_EFECTO = 'No tiene efecto en el ISR en su régimen.';

  it.each(['opcional_simplificado', 'exento', 'no_aplica'])('con %s no hay efecto en el ISR', (regimenIsr) => {
    expect(avisosDelCastigo({ ...formal, regimenIsr })).toEqual([SIN_VUELTA, SIN_EFECTO]);
    expect(avisosDeLaRecuperacion({ ...formal, regimenIsr })).toEqual([SIN_EFECTO]);
  });

  it('sobre las utilidades puede ser deducible y lo recuperado es renta, sin plazos ni método', () => {
    const datos = { ...formal, regimenIsr: 'utilidades' };
    const [, efecto] = avisosDelCastigo(datos);
    expect(efecto).toMatch(/^Puede ser deducible del ISR \(art\. 21\).*antes de que la deuda prescriba/);
    expect(efecto).not.toMatch(/dos años|método/);
    expect(avisosDeLaRecuperacion(datos)[0]).toMatch(/^Si este castigo se dedujo.*renta gravada del período/);
  });

  it('sin régimen registrado no afirma que no hay efecto y dice dónde registrarlo', () => {
    const datos = { ...formal, regimenIsr: 'sin_datos' };
    const [, alCastigar] = avisosDelCastigo(datos);
    expect(alCastigar).toMatch(/No está registrado.*para esta fecha.*Regístrelo al editar la empresa/);
    expect(avisosDeLaRecuperacion(datos)[0]).toMatch(/para la fecha del castigo.*Regístrelo al editar la empresa/);
    const sinLibro = { ...datos, libroDeComprasActivo: false };
    expect(avisosDelCastigo(sinLibro)[1]).toMatch(/Se registra en Libro de compras; pida a soporte que lo active\.$/);
  });

  it('lo de control no se trata como deducible; sin inscripción es solo control', () => {
    const datos = {
      clase: 'control' as const,
      tipo: 'comprobante_interno',
      regimenIsr: 'utilidades',
      libroDeComprasActivo: true,
    };
    expect(avisosDelCastigo({ ...datos, inscrita: true })[0]).toMatch(/no esté documentada y declarada/i);
    expect(avisosDelCastigo({ ...datos, inscrita: false })).toEqual(['Solo control.']);
    expect(avisosDeLaRecuperacion({ ...datos, inscrita: false })).toEqual(['Solo control.']);
  });

  it('la clase sale del tipo del cargo', () => {
    expect(claseDelCargo({ tipo: 'comprobante_interno' })).toBe('control');
    expect(claseDelCargo({ tipo: 'factura' })).toBe('formal');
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
