import { describe, expect, it } from 'vitest';
import { columnasDeLotes } from './lotes.columnas.js';

const finalidades = (especies: Parameters<typeof columnasDeLotes>[1]) => {
  const columna = columnasDeLotes({ fincas: async () => [] }, especies).find(({ clave }) => clave === 'finalidad');
  return columna && 'opciones' in columna ? columna.opciones : undefined;
};

describe('Excel de lotes', () => {
  it('ofrece «postura» solo a quien maneja aves', () => {
    expect(finalidades(['bovino', 'ave'])).toHaveProperty('postura', 'Postura');
    expect(finalidades(['bovino'])).not.toHaveProperty('postura');
  });
});
