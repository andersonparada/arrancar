import { describe, expect, it } from 'vitest';
import { aCentavos, deCentavos, sumarMontos } from './dinero';

describe('dinero en centavos', () => {
  it('pasa texto a centavos, con coma decimal y signo', () => {
    expect(aCentavos('1250.50')).toBe(125050);
    expect(aCentavos('12,5')).toBe(1250);
    expect(aCentavos('-3')).toBe(-300);
    expect(aCentavos('abc')).toBeNull();
  });

  it('devuelve texto con dos decimales', () => {
    expect(deCentavos(125050)).toBe('1250.50');
    expect(deCentavos(-5)).toBe('-0.05');
  });

  it('suma e ignora lo que no es importe', () => {
    expect(sumarMontos(['10.10', '0.20', 'x'])).toBe('10.30');
  });
});
