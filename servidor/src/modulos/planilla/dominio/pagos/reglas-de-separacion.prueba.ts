import { describe, expect, it } from 'vitest';
import type { RetiroDePlanilla } from './datos-de-pago.js';
import {
  avisoDeSeparacion,
  conflictoDeFunciones,
  exigirQuienPuedeAnularRetiro,
  exigirQuienPuedeDejarFaltante,
} from './reglas-de-separacion.js';

const retiro = (cambios: Partial<RetiroDePlanilla> = {}) =>
  ({ custodioUsuarioId: 'custodio', creadoPor: 'abrio', forma: 'nota_de_debito', ...cambios }) as RetiroDePlanilla;

describe('separación de funciones del retiro', () => {
  it('el custodio siempre tiene conflicto; quien abrió, solo si fue con nota de débito', () => {
    expect(conflictoDeFunciones(retiro(), 'custodio')).toBe('custodio');
    expect(conflictoDeFunciones(retiro(), 'abrio')).toBe('abrio_con_nota');
    expect(conflictoDeFunciones(retiro({ forma: 'cheque' }), 'abrio')).toBeNull();
    expect(conflictoDeFunciones(retiro({ forma: 'cheque' }), 'custodio')).toBe('custodio');
    expect(conflictoDeFunciones(retiro(), 'otro')).toBeNull();
  });

  it('un faltante exige permiso de anular', () => {
    const base = { faltanteCentavos: 1000, puedeAnular: true, conflicto: null, separacion: 'bloquear' as const };
    expect(exigirQuienPuedeDejarFaltante(base)).toBeNull();
    expect(() => exigirQuienPuedeDejarFaltante({ ...base, puedeAnular: false })).toThrow('permiso de anular');
  });

  it('con bloquear, el custodio y quien abrió con nota no dejan faltante', () => {
    const base = { faltanteCentavos: 1000, puedeAnular: true, separacion: 'bloquear' as const };
    expect(() => exigirQuienPuedeDejarFaltante({ ...base, conflicto: 'custodio' })).toThrow('custodio');
    expect(() => exigirQuienPuedeDejarFaltante({ ...base, conflicto: 'abrio_con_nota' })).toThrow('abrió el retiro');
  });

  it('con avisar se permite y devuelve el conflicto para avisar', () => {
    const base = { faltanteCentavos: 1000, puedeAnular: true, separacion: 'avisar' as const };
    expect(exigirQuienPuedeDejarFaltante({ ...base, conflicto: 'custodio' })).toBe('custodio');
    expect(exigirQuienPuedeAnularRetiro({ conflicto: 'abrio_con_nota', separacion: 'avisar' })).toBe('abrio_con_nota');
  });

  it('sin faltante no se exige nada, ni siquiera el permiso', () => {
    const datos = { faltanteCentavos: 0, puedeAnular: false, conflicto: 'custodio' as const };
    expect(exigirQuienPuedeDejarFaltante({ ...datos, separacion: 'bloquear' })).toBeNull();
  });

  it('anular con bloquear excluye a las mismas personas', () => {
    const base = { separacion: 'bloquear' as const };
    expect(exigirQuienPuedeAnularRetiro({ ...base, conflicto: null })).toBeNull();
    expect(() => exigirQuienPuedeAnularRetiro({ ...base, conflicto: 'custodio' })).toThrow('custodio');
    expect(() => exigirQuienPuedeAnularRetiro({ ...base, conflicto: 'abrio_con_nota' })).toThrow('abrió el retiro');
  });

  it('el aviso nombra el conflicto', () => {
    expect(avisoDeSeparacion('custodio').detalle).toContain('custodio');
    expect(avisoDeSeparacion('abrio_con_nota').detalle).toContain('abrió');
  });
});
