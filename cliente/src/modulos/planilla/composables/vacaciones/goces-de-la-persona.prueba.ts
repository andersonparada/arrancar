import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Novedad } from '../../servicios/novedades.api';
import { gocesDeLaLista } from './goces-de-la-persona';

const novedad = (cambios: Partial<Novedad>) =>
  ({
    id: 'a',
    fecha: '2027-03-01',
    cantidad: '17.00',
    motivoDeAusencia: 'vacaciones',
    estado: 'vigente',
    diasHabiles: '15.00',
    pagoDeVacaciones: 'planilla',
    planillaId: null,
    ...cambios,
  }) as Novedad;

beforeEach(() => setActivePinia(createPinia()));

describe('las vacaciones en la ficha', () => {
  it('solo las vigentes, de la más reciente a la más antigua', () => {
    const lista = gocesDeLaLista([
      novedad({}),
      novedad({ id: 'b', fecha: '2027-08-02', planillaId: 'p' }),
      novedad({ id: 'c', estado: 'anulada' }),
      novedad({ id: 'd', motivoDeAusencia: 'injustificada' }),
    ]);

    expect(lista.map((goce) => [goce.id, goce.enPlanilla])).toEqual([
      ['b', true],
      ['a', false],
    ]);
    expect(lista[1]!.fechas).toContain('17');
    expect(lista[1]!.detalle).toContain('se pagan aparte');
  });
});
