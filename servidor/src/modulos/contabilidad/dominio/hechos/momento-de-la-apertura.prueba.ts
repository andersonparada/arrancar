import { describe, expect, it } from 'vitest';
import { despuesDeArmar } from './momento-de-la-apertura.js';

const armada = new Date('2027-01-20T10:00:00Z');
const antes = new Date('2027-01-20T09:59:00Z');
const contexto = { aperturaArmadaEn: armada };

describe('si algo pasó después de armar la apertura', () => {
  it('por la hora, o por haberse procesado en línea con esa apertura ya armada', () => {
    expect(despuesDeArmar({ ocurridoEn: armada }, contexto)).toBe(true);
    expect(despuesDeArmar({ ocurridoEn: antes }, contexto)).toBe(false);
    expect(despuesDeArmar({ ocurridoEn: antes, aperturaVista: armada }, contexto)).toBe(true);
  });

  it('al rearmar lo visto deja de coincidir; sin apertura nada es posterior', () => {
    const rearmada = { aperturaArmadaEn: new Date('2027-02-01T10:00:00Z') };
    expect(despuesDeArmar({ ocurridoEn: antes, aperturaVista: armada }, rearmada)).toBe(false);
    expect(despuesDeArmar({ ocurridoEn: armada }, { aperturaArmadaEn: null })).toBe(false);
  });
});
