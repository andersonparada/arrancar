import { describe, expect, it } from 'vitest';
import { emparejarTarjetas } from './cambios-del-dia.js';
import { llaveDelLugar } from './lugar-de-la-tarjeta.js';

const lote = (id: string, areaM2: string | null = null) => ({ tipo: 'parcela' as const, id, areaM2, cantidad: null });

const tarjeta = (id: string, cambios: object = {}) => ({
  id,
  formaDeLaborId: 'f',
  textoDelLugar: null as string | null,
  lugar: { cicloId: 'c1', lugares: [lote('p1')] },
  cadaUnoEnLoSuyo: false,
  generalElegido: false,
  orden: 1,
  modoDeCantidad: null,
  totalDelGrupo: null,
  ...cambios,
});

describe('lugar de una tarjeta en una siembra', () => {
  it('es el mismo aunque el área venga escrita distinto', () => {
    const a = { cicloId: 'c1', lugares: [lote('p1', '10.00')] };

    expect(llaveDelLugar(a)).toBe(llaveDelLugar({ cicloId: 'c1', lugares: [lote('p1', '10')] }));
    expect(llaveDelLugar(a)).not.toBe(llaveDelLugar({ cicloId: 'c1', lugares: [lote('p2', '10')] }));
  });

  it('la tarjeta del mismo lugar conserva su fila y su texto guardado', () => {
    const cambios = emparejarTarjetas([tarjeta('t1', { textoDelLugar: 'Papaya, Lote 1' })], [tarjeta('n1')]);

    expect(cambios.escritas).toEqual([expect.objectContaining({ id: 't1', textoDelLugar: 'Papaya, Lote 1' })]);
    expect(cambios.retiradas).toEqual([]);
  });

  it('en otra siembra es otra tarjeta', () => {
    const otra = tarjeta('n1', { lugar: { cicloId: 'c2', lugares: [lote('p1')] } });

    expect(emparejarTarjetas([tarjeta('t1')], [otra])).toMatchObject({ agregadas: [otra], retiradas: ['t1'] });
  });
});
