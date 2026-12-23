import { describe, expect, it } from 'vitest';
import type { CicloParaLabor } from '../../servicios/catalogos-de-cultivos.api';
import type { ContratoParaRenta, LoteDeContrato } from '../../servicios/contratos-en-especie.api';
import { avisoDeLotesDeOtroContrato, cicloOfrecido, opcionesDeCiclosDelContrato } from './opciones-de-renta';

const contrato = { localidadId: 'f', parcelas: [{ parcelaId: 't' }] } as ContratoParaRenta;
const ciclo = (id: string, ...parcelas: string[]) =>
  ({
    ...{ id, codigo: id, nombre: id, localidadId: 'f' },
    parcelas: parcelas.map((parcelaId) => ({ parcelaId })),
  }) as CicloParaLabor;
const lote = (parcelaId: string, numero: number | null = null): LoteDeContrato => ({
  ...{ parcelaId, madreId: 't', codigo: parcelaId, nombre: parcelaId },
  mandaOtro: numero === null ? null : { numero },
});

describe('las siembras de un contrato', () => {
  const ciclos = [ciclo('en-lote', 'l1'), ciclo('en-terreno', 't'), ciclo('ajena', 'x')];

  it('ofrece las del terreno y las de sus divisiones', () => {
    const valores = opcionesDeCiclosDelContrato(ciclos, contrato, [lote('l1')]).map((o) => o.valor);

    expect(valores).toEqual([null, 'en-lote', 'en-terreno']);
  });

  it('sin divisiones ofrece solo las de la parcela escrita', () => {
    expect(opcionesDeCiclosDelContrato(ciclos, contrato).map((o) => o.valor)).toEqual([null, 'en-terreno']);
  });

  it('no da por elegido un ciclo que no se está ofreciendo', () => {
    const sinLotes = opcionesDeCiclosDelContrato(ciclos, contrato);

    expect(cicloOfrecido('en-lote', sinLotes)).toBeNull();
    expect(cicloOfrecido('en-terreno', sinLotes)).toBe('en-terreno');
  });

  it('avisa de los lotes de la siembra en que manda otro contrato', () => {
    const lotes = [lote('Pante 4', 5), lote('Pante 3', 5), lote('Pante 5'), lote('Pante 9', 5)];

    expect(avisoDeLotesDeOtroContrato(ciclo('c', 'Pante 3', 'Pante 4', 'Pante 5'), lotes)).toBe(
      'En Pante 3 y 1 más hoy manda otro contrato (el 5): revise que esta renta sea de este.',
    );
    expect(avisoDeLotesDeOtroContrato(ciclo('c', 'Pante 5'), lotes)).toBeNull();
    expect(avisoDeLotesDeOtroContrato(undefined, lotes)).toBeNull();
  });
});
