import { describe, expect, it } from 'vitest';
import { AVISOS_DE_OBRA_EN_USO, avisosDeObraEnUso, type CambioSobreObras } from './aviso-de-obra-en-uso.js';

const aviso = (registro: CambioSobreObras['registro'], conContabilidad: boolean, conActivosFijos: boolean) =>
  avisosDeObraEnUso({ obrasEnUso: ['a'], registro, conContabilidad, conActivosFijos });

describe('el aviso del costo de una obra en uso', () => {
  it.each(['costo', 'rebaja'] as const)('en %s depende de los módulos activos', (registro) => {
    const textos = AVISOS_DE_OBRA_EN_USO[registro];

    expect(aviso(registro, true, true)).toEqual([textos.conContabilidad]);
    expect(aviso(registro, true, false)).toEqual([textos.conContabilidad]);
    expect(aviso(registro, false, true)).toEqual([textos.soloActivosFijos]);
    expect(aviso(registro, false, false)).toEqual([]);
  });

  it('no sale sin obras en uso', () => {
    const cambio = { registro: 'costo' as const, conContabilidad: true, conActivosFijos: true };

    expect(avisosDeObraEnUso({ ...cambio, obrasEnUso: [] })).toEqual([]);
  });
});
