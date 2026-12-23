import { describe, expect, it } from 'vitest';
import { AVISO_DE_OBRA_EN_USO, avisosDeObraEnUso } from './aviso-de-obra-en-uso.js';

describe('el aviso del costo de una obra en uso', () => {
  it('sale si una obra ya no lo recibe y hay Contabilidad', () => {
    expect(avisosDeObraEnUso({ obrasEnUso: ['a'], ajusteDeLoSalido: 'segun_destino' })).toEqual([AVISO_DE_OBRA_EN_USO]);
  });

  it('no sale sin obras en uso ni con Contabilidad apagada', () => {
    expect(avisosDeObraEnUso({ obrasEnUso: [], ajusteDeLoSalido: 'segun_destino' })).toEqual([]);
    expect(avisosDeObraEnUso({ obrasEnUso: ['a'], ajusteDeLoSalido: null })).toEqual([]);
  });
});
