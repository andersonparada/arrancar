import { describe, expect, it } from 'vitest';
import { ultimoArticuloEntregado, type EntregaDeRenta } from './ultima-renta-entregada.js';

const devengo = (articuloId: string, fecha: string, cambios: Partial<EntregaDeRenta> = {}): EntregaDeRenta => ({
  ...{ articuloId, fecha, cicloId: 'c1', cantidad: '10.0000', delCierre: false },
  registradaEn: new Date('2026-06-01'),
  ...cambios,
});

const ajuste = (articuloId: string, fecha: string, cambios: Partial<EntregaDeRenta> = {}) =>
  devengo(articuloId, fecha, { delCierre: true, ...cambios });

describe('el artículo de la última renta del contrato', () => {
  it('cuenta lo devengado por un cierre; sin nada, no hay', () => {
    expect(ultimoArticuloEntregado([])).toBeNull();
    expect(ultimoArticuloEntregado([ajuste('maiz', '2025-10-20')])).toBe('maiz');
  });

  it('un ajuste en cero o negativo no entrega nada', () => {
    const anterior = ajuste('maiz', '2025-10-20', { cicloId: 'c0' });

    expect(ultimoArticuloEntregado([anterior, ajuste('silo', '2026-10-20', { cantidad: '0.0000' })])).toBe('maiz');
    expect(ultimoArticuloEntregado([anterior, ajuste('silo', '2026-10-20', { cantidad: '-3.0000' })])).toBe('maiz');
  });

  it('los devengos que un cierre revirtió hasta cero tampoco cuentan; revertidos en parte, sí', () => {
    const anterior = devengo('maiz', '2025-05-01', { cicloId: 'c0' });
    const entregas = (revertido: string) => [
      anterior,
      devengo('silo', '2026-05-01'),
      ajuste('silo', '2026-10-20', { cantidad: revertido }),
    ];

    expect(ultimoArticuloEntregado(entregas('-10.0000'))).toBe('maiz');
    expect(ultimoArticuloEntregado(entregas('-4.0000'))).toBe('silo');
  });

  it('en el mismo mes gana el ajuste; entre ajustes, el cierre posterior y luego el registrado después', () => {
    const delMes = devengo('maiz', '2026-10-01', { cicloId: 'c2' });
    const temprano = ajuste('silo', '2026-10-05');

    expect(ultimoArticuloEntregado([delMes, temprano])).toBe('silo');
    expect(ultimoArticuloEntregado([temprano, ajuste('elote', '2026-10-20', { cicloId: 'c3' })])).toBe('elote');
    const despues = ajuste('frijol', '2026-10-05', { cicloId: 'c4', registradaEn: new Date('2026-07-01') });
    expect(ultimoArticuloEntregado([temprano, despues])).toBe('frijol');
  });
});
