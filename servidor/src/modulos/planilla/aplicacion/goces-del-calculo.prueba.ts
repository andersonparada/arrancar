import { describe, expect, it } from 'vitest';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { Periodo } from '../dominio/periodos-de-planilla.js';
import { GocesDelCalculo } from './goces-del-calculo.js';
import type { PlanillaParaLeer } from './puertos/puertos-de-calculo.js';

/** El rango de goces que pide una planilla con ese período. */
async function rangoLeido(periodo: Periodo): Promise<Periodo> {
  let leido: Periodo | undefined;
  const goces = new GocesDelCalculo({
    goces: {
      bloquearPersonas: async () => {},
      deLasPersonas: async (_: readonly string[], rango: Periodo) => {
        leido = rango;
        return [];
      },
      sinPagar: async () => new Set<string>(),
      porPagar: async () => [],
      porCompletar: async () => [],
      completadosEn: async () => [],
      complementosMedidosEn: async () => new Map(),
      contarPorPagar: async () => 0,
    },
    valorador: {} as never,
  });
  const planilla: PlanillaParaLeer = { planillaId: 'p', grupoDePagoId: 'g', tipo: 'ordinaria', ...periodo };
  await goces.de({} as Operador, planilla, []);
  return leido!;
}

describe('los goces que lee una planilla', () => {
  it.each([
    ['la que completa el mes, todo su mes', { desde: '2026-03-23', hasta: '2026-03-29' }, '2026-03-01'],
    ['la primera del mes, las dos semanas anteriores', { desde: '2026-04-06', hasta: '2026-04-12' }, '2026-03-23'],
    [
      'la partida entre dos meses, las dos semanas anteriores',
      { desde: '2026-03-30', hasta: '2026-04-05' },
      '2026-03-16',
    ],
  ])('%s', async (_, periodo, inicio) => {
    expect(await rangoLeido(periodo)).toEqual({ desde: inicio, hasta: periodo.hasta });
  });
});
