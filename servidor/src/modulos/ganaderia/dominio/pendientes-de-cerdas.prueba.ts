import { describe, expect, it } from 'vitest';
import { sumarDias } from './ganancia-diaria.js';
import {
  aunSeDiagnostica,
  fechaDeDestetarLaCamada,
  fechaDeRepetirCelo,
  fechaDeServirLaDestetada,
  partoEstaCerca,
} from './pendientes-de-cerdas.js';

const PARTO = '2026-03-01';
const enDias = (dias: number) => sumarDias(PARTO, dias);

describe('pendientes de las cerdas', () => {
  it.each([
    { inicio: 21, ultimo: 60 },
    { inicio: 42, ultimo: 72 },
    { inicio: 60, ultimo: 90 },
  ])('«Por destetar» con $inicio días va del día $inicio al $ultimo', ({ inicio, ultimo }) => {
    const sale = (dia: number) => fechaDeDestetarLaCamada(PARTO, inicio, enDias(dia)) !== null;

    expect([sale(inicio - 1), sale(inicio), sale(ultimo), sale(ultimo + 1)]).toEqual([false, true, true, false]);
  });

  it('repite celo de 18 a 24 días y se diagnostica hasta los 40', () => {
    const celo = (dia: number) => fechaDeRepetirCelo(PARTO, enDias(dia)) !== null;

    expect([celo(17), celo(18), celo(24), celo(25)]).toEqual([false, true, true, false]);
    expect([aunSeDiagnostica(PARTO, enDias(40)), aunSeDiagnostica(PARTO, enDias(41))]).toEqual([true, false]);
  });

  it('el parto se avisa 7 días antes y la destetada de 7 a 45 días', () => {
    expect([partoEstaCerca(enDias(8), PARTO), partoEstaCerca(enDias(7), PARTO)]).toEqual([false, true]);
    const servir = (dia: number) => fechaDeServirLaDestetada(PARTO, enDias(dia)) !== null;
    expect([servir(6), servir(7), servir(45), servir(46)]).toEqual([false, true, true, false]);
  });
});
