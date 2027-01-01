import { describe, expect, it } from 'vitest';
import { baseDelCodigoDeCiclo } from './codigo-de-ciclo';

describe('baseDelCodigoDeCiclo', () => {
  it('junta el cultivo, sin tildes ni espacios, y el año de la siembra', () => {
    expect(baseDelCodigoDeCiclo('Maíz', '2027-05-01')).toBe('MAIZ-2027');
    expect(baseDelCodigoDeCiclo('Chile pimiento de temporada', '2027-05-01')).toBe('CHILEPIMIENT-2027');
  });

  it('sin fecha propone solo el cultivo y sin cultivo, nada', () => {
    expect(baseDelCodigoDeCiclo('Café', '')).toBe('CAFE');
    expect(baseDelCodigoDeCiclo(null, '2027-05-01')).toBe('');
  });
});
