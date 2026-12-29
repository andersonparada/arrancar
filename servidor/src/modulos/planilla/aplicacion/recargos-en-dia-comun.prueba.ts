import { describe, expect, it } from 'vitest';
import type { DetalleDelDescanso, DiaAnotado, PlanillaConDias } from './puertos/puertos-de-dias-comunes.js';
import { RecargosEnDiaComun } from './recargos-en-dia-comun.js';

const PLANILLA: PlanillaConDias = {
  id: 'p',
  grupoDePagoId: 'g',
  desde: '2026-12-21',
  hasta: '2026-12-27',
  aprobada: false,
  finiquito: false,
};

const MEDIO_ASUETO: DetalleDelDescanso = {
  descanso: 'mas_de_medio_dia',
  esAsueto: true,
  jornada: 800,
  fechaAncla: '2026-01-05',
  aDestajo: false,
  conSueldo: false,
};

const anotado = (clase: DiaAnotado['clase'], cantidad: string): DiaAnotado => ({
  novedadId: clase,
  trabajadorId: 't',
  nombre: 'Ana',
  fecha: '2026-12-24',
  clase,
  cantidad,
  parteDelDia: null,
  origen: 'manual',
  conceptoId: 'c',
  descansoMovidoA: null,
  pagado: '0',
});

const recargos = (manana: DiaAnotado[]) =>
  new RecargosEnDiaComun(
    {
      recargos: async () => [anotado('horas_en_descanso_o_asueto', '8.00')],
      anotados: async () => manana,
    },
    { delDia: async () => new Map([['t', MEDIO_ASUETO]]) },
  ).de(PLANILLA);

describe('los recargos de un medio asueto', () => {
  it('el día entero sin la mañana se señala', async () => {
    expect(await recargos([])).toMatchObject([{ horas: 800, comunes: [] }]);
  });

  it('las unidades de la mañana cuentan como día común: no se suma además medio jornal', async () => {
    expect(await recargos([anotado('unidades', '20')])).toEqual([]);
  });
});
