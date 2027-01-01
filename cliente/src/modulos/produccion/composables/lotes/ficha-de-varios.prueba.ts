import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Lote, ProductoDeLote } from '../../servicios/lotes.api';
import { detallesDeProducto } from './filas-de-productos';
import { resumenDeAprovechamiento } from './textos-de-varios';

const queso: ProductoDeLote = {
  ...{ articuloId: 'queso', articuloNombre: 'Queso', clase: 'principal' },
  ...{ unidadNombre: 'Kilogramo', unidadBaseNombre: 'Libra', cantidadEnBase: '22.0462' },
  ...{ cantidadBuena: '10', cantidadDanada: '0', loteCodigo: null, venceEl: null },
  ...{ costo: '300.00', costoPorUnidad: '30.00' },
};

const consumo = (cantidadUsada: string, loteCodigo: string, cantidadPerdida = '0') => ({
  ...{ renglonId: 'base', articuloId: 'leche', articuloNombre: 'Leche', unidadNombre: 'Litro', esBase: true },
  ...{ cantidadEsperada: '0', cantidadUsada, cantidadPerdida, loteCodigo, nota: null },
});

describe('la ficha de un lote de varios productos', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('el costo por unidad va con la unidad en que se anotó, no con la de la bodega', () => {
    const etiquetas = detallesDeProducto(queso).map((d) => d.etiqueta);

    expect(etiquetas).toContain('Costo por kilogramo');
    expect(etiquetas).not.toContain('Costo por libra');
  });

  it('suma la materia prima que salió de varios lotes de bodega', () => {
    const lote = {
      productos: [{ ...queso, unidadNombre: 'Libra', cantidadBuena: '28' }],
      consumos: [consumo('0', 'A', '5'), consumo('60', 'B'), consumo('40', 'C')],
    } as unknown as Lote;

    const resumen = resumenDeAprovechamiento(lote)!;

    expect(resumen.grande).toBe('3.57 litros de leche por cada libra de queso');
    expect(resumen.detalle).toMatch(/^Se usaron 100(\.00)? litros de leche\.$/);
  });
});
