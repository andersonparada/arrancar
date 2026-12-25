import { describe, expect, it } from 'vitest';
import {
  fechaDelPlan,
  partidasDeAlta,
  type ContextoDeReglas,
  type EventoParaRegla,
  type PartidaPlanificada,
} from './plan-de-hecho.js';
import { planDesdeElInicio } from './plan-desde-el-inicio.js';

const contexto: ContextoDeReglas = {
  fechaDeInicio: '2026-01-01',
  inicioDeLaEmpresa: null,
  aperturaArmadaEn: null,
  ejerciciosCerrados: new Set(),
  comisionesConFactura: 'por_libro_de_compras',
  ajusteDeLoSalido: 'segun_destino',
};
const evento: EventoParaRegla = { id: 'e', nombre: 'x.y', version: 1, datos: {}, ocurridoEn: new Date('2026-03-01') };
const partida = (fechaDelHecho: string, extra: Partial<PartidaPlanificada> = {}): PartidaPlanificada => ({
  fechaDelHecho,
  glosa: 'Hecho',
  origen: { modulo: 'inventarios.documentos', documentoId: 'd' },
  lineas: [],
  ...extra,
});

describe('planes de varias partidas y en espera', () => {
  it('con varias partidas, las de antes del inicio se caen y la fecha del hecho es la menor', () => {
    const plan = { tipo: 'partidas' as const, partidas: [partida('2026-02-01'), partida('2025-12-01')] };

    expect(fechaDelPlan(plan)).toBe('2025-12-01');
    expect(planDesdeElInicio(plan, contexto, evento)).toEqual({ tipo: 'partidas', partidas: [partida('2026-02-01')] });
  });

  it('sin ninguna partida desde el inicio, el hecho es anterior al inicio', () => {
    const plan = { tipo: 'partidas' as const, partidas: [partida('2025-12-01')] };

    expect(planDesdeElInicio(plan, contexto, evento)).toBeNull();
  });

  it('un hecho en espera anterior al inicio no espera', () => {
    const plan = { tipo: 'en_espera' as const, codigo: 'x', detalle: 'y', partidas: [partida('2025-12-01')] };

    expect(planDesdeElInicio(plan, contexto, evento)).toBeNull();
  });

  it('en espera cuenta como alta; una partida accesoria, no', () => {
    const espera = { tipo: 'en_espera' as const, codigo: 'x', detalle: 'y', partidas: [partida('2026-02-01')] };

    expect(partidasDeAlta(espera)).toHaveLength(1);
    expect(partidasDeAlta({ tipo: 'partida', partida: partida('2026-02-01', { accesoria: true }) })).toEqual([]);
  });

  it('la corrección es el alta de su origen solo si cambia de origen', () => {
    const corregida = (anterior: string) => ({
      tipo: 'correccion' as const,
      cancelacion: {
        fechaDelHecho: '2026-02-01',
        origen: { ...partida('2026-02-01').origen, documentoId: anterior },
        cancelacion: { forma: 'cancelar' as const, sinVeto: true },
        motivo: 'Se corrigió',
      },
      partida: partida('2026-02-01'),
    });

    expect(partidasDeAlta(corregida('otro'))).toHaveLength(1);
    expect(partidasDeAlta(corregida(partida('2026-02-01').origen.documentoId))).toEqual([]);
  });
});
