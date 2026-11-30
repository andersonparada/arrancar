import { describe, expect, it } from 'vitest';
import { agruparPorBodega, coincideConLaBusqueda } from './agrupar-saldos';
import { saldoDePrueba } from './saldos-de-prueba.soporte';

const saldos = [
  saldoDePrueba({ id: '1', articuloNombre: 'Frijol', bodegaId: 'b2', bodegaNombre: 'Zona fría', costoTotal: '50.25' }),
  saldoDePrueba({
    id: '2',
    articuloNombre: 'Maíz',
    bodegaId: 'b1',
    bodegaNombre: 'Bodega central',
    costoTotal: '100.00',
  }),
  saldoDePrueba({
    id: '3',
    articuloNombre: 'Arroz',
    bodegaId: 'b1',
    bodegaNombre: 'Bodega central',
    costoTotal: '20.10',
  }),
];

describe('agrupar los saldos por bodega', () => {
  it('ordena las bodegas y los artículos por nombre y suma el valor', () => {
    const grupos = agruparPorBodega(saldos);
    expect(grupos.map((grupo) => grupo.bodegaNombre)).toEqual(['Bodega central', 'Zona fría']);
    expect(grupos[0]!.saldos.map((saldo) => saldo.articuloNombre)).toEqual(['Arroz', 'Maíz']);
    expect(grupos[0]!.valor).toBe('120.10');
  });

  it('dentro de un artículo y lote, la capa más antigua va primero', () => {
    const capas = [
      saldoDePrueba({ id: 'nueva', fechaDeCapa: '2026-01-01' }),
      saldoDePrueba({ id: 'vieja', fechaDeCapa: '2025-06-01' }),
    ];
    expect(agruparPorBodega(capas)[0]!.saldos.map((saldo) => saldo.id)).toEqual(['vieja', 'nueva']);
  });

  it('sin ver costos, el valor del grupo queda nulo', () => {
    const sinCostos = saldos.map((saldo) => ({ ...saldo, costoTotal: null }));
    expect(agruparPorBodega(sinCostos)[0]!.valor).toBeNull();
  });

  it('la búsqueda ignora mayúsculas y tildes y mira artículo, lote y bodega', () => {
    expect(coincideConLaBusqueda(saldos[1]!, 'MAIZ')).toBe(true);
    expect(coincideConLaBusqueda(saldos[1]!, 'central')).toBe(true);
    expect(coincideConLaBusqueda(saldoDePrueba({ loteCodigo: 'L-77' }), 'l-7')).toBe(true);
    expect(coincideConLaBusqueda(saldos[1]!, 'frijol')).toBe(false);
    expect(agruparPorBodega(saldos, 'frijol')).toHaveLength(1);
    expect(agruparPorBodega(saldos, 'nada')).toEqual([]);
  });
});
