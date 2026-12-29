import { describe, expect, it } from 'vitest';
import { hallazgoDeBasesDistintas } from './bases-distintas.js';

const bien = (baseContableCentavos: number, baseFiscalCentavos: number) => ({
  baseContableCentavos,
  baseFiscalCentavos,
});

describe('el aviso de bases contables y fiscales distintas', () => {
  it('no dice nada si no hay bienes o todas coinciden', () => {
    expect(hallazgoDeBasesDistintas([])).toEqual([]);
    expect(hallazgoDeBasesDistintas([bien(100, 100)])).toEqual([]);
  });

  it('cuenta solo los que difieren y es un aviso: no pide motivo', () => {
    const [aviso] = hallazgoDeBasesDistintas([bien(100, 90), bien(50, 50)]);

    expect(aviso).toMatchObject({ codigo: 'bases_fiscales_y_contables_distintas', nivel: 'aviso' });
    expect(aviso!.mensaje).toMatch(/^1 bien tiene/);
    expect(hallazgoDeBasesDistintas([bien(1, 2), bien(3, 4)])[0]!.mensaje).toMatch(/^2 bienes tienen/);
  });
});
