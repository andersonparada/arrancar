import { describe, expect, it } from 'vitest';
import { avisosDeDivisionesDelContrato, type ContratoConParcelas } from './avisos-de-contrato-y-divisiones.js';

const nodo = (parcelaId: string, madreId: string | null, nombre: string) => ({
  ...{ parcelaId, madreId, nombre, activa: true },
  superficieUtilM2: null,
});
const arbol = [nodo('t', null, 'El Rosario'), nodo('l3', 't', 'Lote 3'), nodo('l4', 't', 'Lote 4')];

const contrato = (numero: number, parcelaId: string, cambios: Partial<ContratoConParcelas> = {}) => ({
  numero,
  estado: 'vigente' as const,
  fechaDeInicio: '2026-01-01',
  fechaDeFin: '2026-12-31',
  prorrogaAutomatica: false,
  fechaDeTerminacion: null,
  parcelas: [{ parcelaId, superficieM2: null as string | null }],
  ...cambios,
});

const PROPIO = 'Lote 3 tiene su propio contrato 15: para ese lote manda el 15.';
const parcial = { parcelas: [{ parcelaId: 't', superficieM2: '500.00' }] };

describe('los avisos de un contrato sobre divisiones', () => {
  it('dice que el lote con contrato propio manda, desde la ficha de cualquiera de los dos', () => {
    const [delTerreno, delLote] = [contrato(12, 't'), contrato(15, 'l3')];

    expect(avisosDeDivisionesDelContrato({ contrato: delTerreno, otros: [delLote], arbol })).toEqual([PROPIO]);
    expect(avisosDeDivisionesDelContrato({ contrato: delLote, otros: [delTerreno], arbol })).toEqual([PROPIO]);
  });

  it('junta en un solo aviso los lotes del mismo contrato', () => {
    const enDos = contrato(15, 'l4', {
      parcelas: [
        { parcelaId: 'l4', superficieM2: null },
        { parcelaId: 'l3', superficieM2: null },
      ],
    });

    expect(avisosDeDivisionesDelContrato({ contrato: contrato(12, 't'), otros: [enDos], arbol })).toEqual([
      'Lote 3 y 1 más tienen su propio contrato 15: para esos lotes manda el 15.',
    ]);
  });

  it('no avisa si las fechas no se cruzan, si el otro ya no está vigente o si ambos listan el lote', () => {
    const despues = contrato(15, 'l3', { fechaDeInicio: '2027-01-01', fechaDeFin: '2027-06-30' });
    const terminado = contrato(16, 'l3', { estado: 'terminado', fechaDeTerminacion: '2026-03-01' });
    const conElLote = contrato(12, 't', {
      parcelas: [
        { parcelaId: 't', superficieM2: null },
        { parcelaId: 'l3', superficieM2: null },
      ],
    });

    expect(avisosDeDivisionesDelContrato({ contrato: contrato(12, 't'), otros: [despues, terminado], arbol })).toEqual(
      [],
    );
    expect(avisosDeDivisionesDelContrato({ contrato: conElLote, otros: [contrato(15, 'l3')], arbol })).toEqual([]);
  });

  it('pide marcar los lotes cuando solo cubre una parte del terreno', () => {
    expect(avisosDeDivisionesDelContrato({ contrato: contrato(12, 't', parcial), otros: [], arbol })).toEqual([
      'El contrato 12 cubre solo una parte de El Rosario: marque qué lotes entran.',
    ]);
  });

  it('no lo pide si ya marcó algún lote o el terreno no tiene divisiones activas', () => {
    const conLote = contrato(12, 't', {
      parcelas: [...parcial.parcelas, { parcelaId: 'l4', superficieM2: null }],
    });
    const sinActivas = [arbol[0]!, { ...arbol[1]!, activa: false }];

    expect(avisosDeDivisionesDelContrato({ contrato: conLote, otros: [], arbol })).toEqual([]);
    expect(
      avisosDeDivisionesDelContrato({ contrato: contrato(12, 't', parcial), otros: [], arbol: sinActivas }),
    ).toEqual([]);
  });
});
