import { describe, expect, it } from 'vitest';
import { criasQueMaman, soloBovinos, textosDelPadre } from './textos-por-especie';

describe('textos según la especie', () => {
  it('con bovinos y búfalos se habla de toros y terneros', () => {
    expect(soloBovinos(['bovino', 'bubalino'])).toBe(true);
    expect(textosDelPadre(['bovino', 'bubalino']).delHato).toBe('Toro del hato (opcional)');
    expect(criasQueMaman('bovino')).toBe('los terneros');
  });

  it('con una sola especie distinta se usa su nombre', () => {
    expect(textosDelPadre(['ovino']).delHato).toBe('Carnero del hato (opcional)');
    expect(textosDelPadre(['equino']).ajeno).toBe('Semental o burro ajeno o pajilla (opcional)');
    expect(criasQueMaman('caprino')).toBe('las crías');
  });

  it('con especies mezcladas se dice macho', () => {
    expect(textosDelPadre(['bovino', 'ovino']).delHato).toBe('Macho del hato (opcional)');
  });
});
