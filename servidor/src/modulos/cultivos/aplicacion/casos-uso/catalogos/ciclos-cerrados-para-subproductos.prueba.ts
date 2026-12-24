import { describe, expect, it } from 'vitest';
import type { CicloDto } from '../../dto/ciclo.dto.js';
import { ciclosCerradosParaSubproductos, soloSubproductos } from './ciclos-cerrados-para-subproductos.js';

const ciclo = (cambios: Partial<CicloDto>) =>
  ({
    id: 'c',
    codigo: 'C-1',
    nombre: 'Maíz',
    localidadId: 'l',
    estado: 'cerrado',
    fechaDeCierre: '2026-09-01',
    parcelas: [],
    ...cambios,
  }) as CicloDto;

describe('ciclosCerradosParaSubproductos', () => {
  const ventana = { hoy: '2026-10-01', dias: 30 };

  it('ofrece los cerrados dentro de la ventana, hasta el último día', () => {
    const lista = ciclosCerradosParaSubproductos(
      [ciclo({ id: 'justo', fechaDeCierre: '2026-09-01' }), ciclo({ id: 'viejo', fechaDeCierre: '2026-08-31' })],
      ventana,
    );

    expect(lista.map(({ id }) => id)).toEqual(['justo']);
  });

  it('no ofrece los abiertos ni los anulados', () => {
    const lista = ciclosCerradosParaSubproductos(
      [ciclo({ estado: 'en_curso', fechaDeCierre: null }), ciclo({ estado: 'anulado', fechaDeCierre: null })],
      ventana,
    );

    expect(lista).toEqual([]);
  });
});

describe('soloSubproductos', () => {
  it('deja solo los productos con papel de subproducto', () => {
    const productos = (['principal', 'coproducto', 'subproducto'] as const).map((papel) => ({
      articuloId: papel,
      articuloNombre: papel,
      papel,
      mermaNormalPct: null,
    }));

    expect(soloSubproductos(productos).map(({ papel }) => papel)).toEqual(['subproducto']);
  });
});
