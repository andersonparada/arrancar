import { describe, expect, it } from 'vitest';
import { corrigeLaCategoriaDelAlta, type CambioPorElParto } from './historial-de-categorias.js';

const cambio = (otro: Partial<CambioPorElParto> = {}): CambioPorElParto => ({
  vigente: { desde: '2027-02-02', motivo: 'alta', proposito: 'cria' },
  pedido: { fecha: '2027-02-02', motivo: 'primer_parto', proposito: 'cria' },
  partos: [{ fecha: '2027-02-02', tipo: 'normal' }],
  ...otro,
});

describe('corrigeLaCategoriaDelAlta', () => {
  it('con el parto el mismo día del alta se corrige sin abrir otra', () => {
    expect(corrigeLaCategoriaDelAlta(cambio())).toBe(true);
  });

  it('no si la categoría no es la del alta, es otro día, otro motivo o cambia el propósito', () => {
    const base = cambio();
    const casos: Partial<CambioPorElParto>[] = [
      { vigente: { ...base.vigente, motivo: 'edad' } },
      { pedido: { ...base.pedido, fecha: '2027-02-01' } },
      { pedido: { ...base.pedido, motivo: 'manual' } },
      { pedido: { ...base.pedido, proposito: 'engorde' } },
    ];
    expect(casos.map((caso) => corrigeLaCategoriaDelAlta(cambio(caso)))).toEqual([false, false, false, false]);
  });

  it('no sin un parto de cría de ese día: un aborto no cuenta', () => {
    expect(corrigeLaCategoriaDelAlta(cambio({ partos: [] }))).toBe(false);
    expect(corrigeLaCategoriaDelAlta(cambio({ partos: [{ fecha: '2027-02-02', tipo: 'aborto' }] }))).toBe(false);
  });
});
