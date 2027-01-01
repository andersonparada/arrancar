import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Lote } from '../../servicios/articulos.api';
import { opcionesDeLotesDelAjuste, type DatosDeLotesDelAjuste } from './opciones-de-lotes-de-ajuste';

const lote = (id: string, vence: string | null): Lote =>
  ({ id, codigo: id, fechaDeVencimiento: vence }) as unknown as Lote;

const datos = (otros: Partial<DatosDeLotesDelAjuste> = {}): DatosDeLotesDelAjuste => ({
  lotes: [lote('agotado', '2027-01-10'), lote('vencido', '2026-12-01')],
  cantidades: new Map([['vencido', '3.5000']]),
  ...{ tipo: 'faltante', elegido: null, unidad: 'Libra', hoy: '2026-12-31' },
  ...otros,
});

const textos = (d: DatosDeLotesDelAjuste) => opcionesDeLotesDelAjuste(d).map((o) => o.texto);

describe('lotes de una línea del ajuste', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('en un faltante ofrece solo lo que tiene existencia y dice cuánto queda; el vencido sigue marcado', () => {
    const [primero, segundo, sobra] = textos(datos());

    expect(primero).toBe('Elija el lote');
    expect(segundo).toMatch(/vencido.*· vencido.*· hay 3[.,]5/);
    expect(sobra).toBeUndefined();
  });

  it('conserva el lote ya elegido aunque esté agotado', () => {
    expect(textos(datos({ elegido: 'agotado' })).join('|')).toMatch(/agotado.*sin existencia/);
  });

  it('en un sobrante ofrece todos, y el agotado lo dice', () => {
    expect(textos(datos({ tipo: 'sobrante' }))).toHaveLength(3);
  });

  it('sin saber las existencias los ofrece como antes', () => {
    const lista = textos(datos({ cantidades: null }));

    expect(lista).toHaveLength(3);
    expect(lista.join('|')).not.toMatch(/hay|sin existencia/);
  });

  it('si no queda ninguno lo dice', () => {
    expect(textos(datos({ cantidades: new Map() }))).toEqual(['No hay lotes con existencia en la bodega']);
  });
});
