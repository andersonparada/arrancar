import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { lotesCubiertos, textoDeQuienManda } from './lotes-cubiertos';

const escrita = (parcelaId: string) => ({ parcelaId, codigo: parcelaId, nombre: parcelaId, superficieM2: null });
const division = (parcelaId: string, madreId: string) => ({
  ...{ parcelaId, madreId, codigo: parcelaId, nombre: parcelaId },
  mandaOtro: null,
});

const resumen = (filas: ReturnType<typeof lotesCubiertos>) => filas.map((f) => `${f.nivel}:${f.parcelaId}`);

describe('los lotes que cubre un contrato', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('pone debajo de cada parcela sus divisiones, por código y con las de más abajo', () => {
    const divisiones = [division('L10', 'T'), division('L2', 'T'), division('P1', 'L2')];

    const filas = lotesCubiertos([escrita('T'), escrita('OTRA')], divisiones);

    expect(resumen(filas)).toEqual(['0:T', '1:L2', '2:P1', '1:L10', '0:OTRA']);
  });

  it('no repite la división que también está escrita en el contrato', () => {
    const filas = lotesCubiertos([escrita('T'), escrita('L1')], [division('L1', 'T')]);

    expect(resumen(filas)).toEqual(['0:T', '0:L1']);
  });

  it('dice qué contrato manda y hasta cuándo', () => {
    expect(textoDeQuienManda({ contratoId: 'c', numero: 5, hasta: '2026-12-31' })).toBe(
      'Manda el contrato 5 hasta el 31/12/2026',
    );
    expect(textoDeQuienManda({ contratoId: 'c', numero: 5, hasta: null })).toBe('Manda el contrato 5');
  });
});
