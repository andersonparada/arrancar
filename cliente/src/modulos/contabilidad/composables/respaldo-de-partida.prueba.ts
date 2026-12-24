import { describe, expect, it } from 'vitest';
import { respaldoDeLaPartida } from './respaldo-de-partida';

const partida = { tipo: 'automatica' as const, glosa: 'Factura EJEMPLO-BANDEJA-2', referenciaDeRespaldo: null };

describe('el respaldo de una partida (4O6)', () => {
  it('la automática nombra el registro que la originó', () => {
    expect(respaldoDeLaPartida(partida)).toBe('Registro de origen: Factura EJEMPLO-BANDEJA-2');
  });

  it('manda la referencia escrita, y una manual sin ella no inventa ninguna', () => {
    expect(respaldoDeLaPartida({ ...partida, referenciaDeRespaldo: 'Acta 3' })).toBe('Acta 3');
    expect(respaldoDeLaPartida({ ...partida, tipo: 'diario' as never })).toBe('—');
  });
});
