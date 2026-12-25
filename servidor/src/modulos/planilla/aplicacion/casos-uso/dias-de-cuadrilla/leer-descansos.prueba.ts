import { describe, expect, it } from 'vitest';
import type { CondicionDelDia } from '../../puertos/puertos-de-dias.js';
import type { DependenciasDeDias } from './dependencias-de-dias.js';
import { descansosConAsueto, descansosDelDia } from './leer-descansos.js';

const asueto = (localidadId: string | null, datos: Record<string, unknown>) => ({
  localidadId,
  nombre: 'Asueto',
  medioDia: false,
  repeticion: 'anual',
  mes: null,
  dia: null,
  fecha: null,
  ...datos,
});

const dependencias = {
  calendario: { asuetosDelAnio: async () => [] },
  fiestas: { activasDe: async () => [asueto('a', { mes: 7, dia: 24 })] },
  consultas: {
    asuetosDeLaEmpresa: async () => [asueto(null, { repeticion: 'unica', fecha: '2026-05-15' })],
    diasTrabajados: async () => new Map<string, number>(),
  },
} as unknown as DependenciasDeDias;

const condiciones = new Map(
  ['a', 'b'].map((localidadId) => [
    `de-${localidadId}`,
    { localidadId, fechaAncla: '2026-03-02', esMadre: false } as CondicionDelDia,
  ]),
);

describe('para quién es asueto el día', () => {
  it('la fiesta anual de la localidad sigue valiendo aunque la empresa tenga un asueto único ese año', async () => {
    const delDia = await descansosDelDia(dependencias, condiciones, '2026-07-24');

    expect(Object.fromEntries(delDia)).toEqual({ 'de-a': 'si', 'de-b': 'no' });
  });
});

describe('el asueto que no es de todos', () => {
  it('cuenta como día libre, pero no se nombra: diría quién es madre', async () => {
    const delDiaDeLaMadre = { fecha: '2026-05-10', nombre: 'Día de la Madre', medioDia: false, aplicaA: 'madres' };
    const conElDeLey = {
      ...dependencias,
      calendario: { asuetosDelAnio: async () => [{ ...delDiaDeLaMadre, origen: 'ley' }] },
    } as unknown as DependenciasDeDias;
    const madre = { localidadId: 'b', fechaAncla: '2026-03-02', esMadre: true } as CondicionDelDia;

    const delDia = await descansosConAsueto(conElDeLey, new Map([['ella', madre]]), '2026-05-10');

    expect(delDia.get('ella')).toEqual({ descanso: 'si', asueto: null });
  });
});
