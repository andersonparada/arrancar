import { describe, expect, it } from 'vitest';
import type { EventoParaRegla } from '../plan-de-hecho.js';
import { ReglaDeCostoDePlanillaAnulado, ReglaDeCostoDePlanillaAsignado } from './cultivos-costo-de-planilla.js';

const linea = { localidadId: 'finca', cultivoId: 'maiz', claseDeCiclo: 'anual', aBolsa: false };
const datos = {
  empresaId: 'e',
  planillaId: 'p',
  fecha: '2026-05-17',
  lineas: [
    { ...linea, montoCentavos: 1000 },
    { ...linea, cultivoId: 'cafe', claseDeCiclo: 'formacion', montoCentavos: -200 },
    { ...linea, cultivoId: null, claseDeCiclo: null, aBolsa: true, montoCentavos: 500 },
  ],
};

const evento = (nombre: string): EventoParaRegla => ({ nombre, datos, ocurridoEn: new Date() }) as EventoParaRegla;

describe('el costo de una planilla en Contabilidad', () => {
  it('descarga la transitoria de la finca contra cada cultivo y la bolsa', () => {
    const plan = new ReglaDeCostoDePlanillaAsignado().planear(evento('cultivos.costo_de_planilla_asignado'));

    if (plan.tipo !== 'partida') throw new Error(plan.tipo);
    expect(plan.partida.lineas.map(({ rol, debe, haber }) => [rol, debe, haber])).toEqual([
      ['cultivos_en_proceso', 1000, 0],
      ['mano_de_obra_por_asignar', 0, 1000],
      ['plantaciones_en_formacion', 0, 200],
      ['mano_de_obra_por_asignar', 200, 0],
      ['costos_agricolas_por_distribuir', 500, 0],
      ['mano_de_obra_por_asignar', 0, 500],
    ]);
  });

  it('al anular la planilla reversa la partida de su origen', () => {
    const plan = new ReglaDeCostoDePlanillaAnulado().planear(evento('cultivos.costo_de_planilla_anulado'));

    expect(plan).toMatchObject({
      tipo: 'cancelacion',
      cancelacion: { origen: { modulo: 'cultivos.costos-de-planilla', documentoId: 'p' } },
    });
  });
});
