import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { ajustesDeSuperficie } from '../superficie/unidades-de-superficie';
import { areaSembradaTotal, equivalenciaPorSuperficie } from './equivalencia-por-superficie';

const ajustes = ajustesDeSuperficie((_clave, predeterminado) => predeterminado);
const UNA_MANZANA_M2 = '6987.37';

describe('areaSembradaTotal', () => {
  it('suma las parcelas del ciclo', () => {
    expect(areaSembradaTotal(['100.50', '200.25'])).toBe('300.75');
    expect(areaSembradaTotal([])).toBe('0.00');
  });
});

describe('equivalenciaPorSuperficie', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('reparte el total del ciclo en el área sembrada, en la unidad de la empresa', () => {
    const texto = equivalenciaPorSuperficie(
      { cantidad: '40', unidad: 'quintal' },
      areaSembradaTotal([UNA_MANZANA_M2, UNA_MANZANA_M2]),
      ajustes,
    );
    expect(texto).toMatch(/^≈ 20(\.0+)? quintal por mz en 2(\.0+)? mz sembradas$/);
  });

  it('muestra el error de escribir un rendimiento por manzana: sale mucho menos por manzana', () => {
    const texto = equivalenciaPorSuperficie(
      { cantidad: '20', unidad: 'quintal' },
      areaSembradaTotal([UNA_MANZANA_M2, UNA_MANZANA_M2, UNA_MANZANA_M2, UNA_MANZANA_M2, UNA_MANZANA_M2]),
      ajustes,
    );
    expect(texto).toMatch(/^≈ 4(\.0+)? quintal por mz en 5(\.0+)? mz sembradas$/);
  });

  it('no dice nada sin cantidad válida o sin área sembrada', () => {
    expect(equivalenciaPorSuperficie({ cantidad: '', unidad: 'quintal' }, UNA_MANZANA_M2, ajustes)).toBeNull();
    expect(equivalenciaPorSuperficie({ cantidad: 'x', unidad: 'quintal' }, UNA_MANZANA_M2, ajustes)).toBeNull();
    expect(equivalenciaPorSuperficie({ cantidad: '10', unidad: 'quintal' }, '0.00', ajustes)).toBeNull();
  });
});
