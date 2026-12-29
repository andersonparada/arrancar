import { describe, expect, it } from 'vitest';
import { mapeadorDeNovedad } from './novedad.mapeador.js';

type Fila = Parameters<typeof mapeadorDeNovedad.aDto>[0];

const fila = (mas: object) => ({ id: 'n', origen: 'manual', ...mas }) as unknown as Fila;

describe('lo producido de unas horas con recargo en lo que ve la pantalla', () => {
  it('va junto, con su unidad; sin ello, no va', () => {
    const con = mapeadorDeNovedad.aDto(fila({ producido: '20.00', unidadProducida: 'caja' }));

    expect(con.loProducido).toEqual({ cantidad: '20.00', unidad: 'caja' });
    expect(con).not.toHaveProperty('producido');
    expect(mapeadorDeNovedad.aDto(fila({ producido: null, unidadProducida: null }))).not.toHaveProperty('loProducido');
  });
});
