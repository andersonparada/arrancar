import { describe, expect, it } from 'vitest';
import { diasDeHueco, proponerAntiguedad, type RelacionAnteriorDeLaCadena } from './antiguedad-de-la-relacion.js';

const anterior = (cambios: Partial<RelacionAnteriorDeLaCadena> = {}): RelacionAnteriorDeLaCadena => ({
  antiguedadDesde: '2025-01-10',
  fechaDeFin: '2025-06-30',
  causaDeFin: 'fin_de_plazo_u_obra',
  naturalezaDelPuesto: 'temporal',
  posibleContratoIndefinido: false,
  finiquitoPagado: true,
  ...cambios,
});

const nueva = { fechaDeInicio: '2026-01-12', naturalezaDelPuesto: 'temporal' as const };
const sinCifra = { diasDeHuecoQueNoCortan: null };

describe('antigüedad propuesta de una relación nueva (§23.7.4)', () => {
  it('sin relación anterior corre desde el inicio y no hay nada que revisar', () => {
    expect(proponerAntiguedad(nueva, { anterior: null, ...sinCifra })).toEqual({
      antiguedadDesde: '2026-01-12',
      porRevisar: false,
    });
  });

  it('con las cuatro condiciones corta: empieza en el inicio y queda por revisar', () => {
    expect(proponerAntiguedad(nueva, { anterior: anterior(), ...sinCifra })).toEqual({
      antiguedadDesde: '2026-01-12',
      porRevisar: true,
    });
  });

  it.each([
    ['la labor anterior era permanente', { naturalezaDelPuesto: 'permanente' as const }],
    ['la anterior era un posible contrato indefinido', { posibleContratoIndefinido: true }],
    ['terminó por otra causa', { causaDeFin: 'renuncia' as const }],
    ['no tiene finiquito pagado', { finiquitoPagado: false }],
  ])('no corta si %s: hereda la antigüedad de la anterior', (_motivo, cambios) => {
    expect(proponerAntiguedad(nueva, { anterior: anterior(cambios), ...sinCifra })).toEqual({
      antiguedadDesde: '2025-01-10',
      porRevisar: false,
    });
  });

  it('no corta si la labor nueva es permanente', () => {
    const permanente = { ...nueva, naturalezaDelPuesto: 'permanente' as const };

    expect(proponerAntiguedad(permanente, { anterior: anterior(), ...sinCifra }).antiguedadDesde).toBe('2025-01-10');
  });

  it('con la cifra del hueco, uno menor no corta y uno igual o mayor sí', () => {
    const huecoDe195 = { anterior: anterior() };

    expect(proponerAntiguedad(nueva, { ...huecoDe195, diasDeHuecoQueNoCortan: 300 }).antiguedadDesde).toBe(
      '2025-01-10',
    );
    expect(proponerAntiguedad(nueva, { ...huecoDe195, diasDeHuecoQueNoCortan: 195 }).antiguedadDesde).toBe(
      '2026-01-12',
    );
  });

  it('cuenta los días completos que pasaron entre el fin y el nuevo inicio', () => {
    expect(diasDeHueco({ fechaDeFin: '2025-06-30' }, '2025-07-01')).toBe(0);
    expect(diasDeHueco({ fechaDeFin: '2025-06-30' }, '2025-07-11')).toBe(10);
  });
});
