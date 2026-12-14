import { describe, expect, it } from 'vitest';
import {
  datosDeJornada,
  edicionDeMangaNueva,
  lotesDeLaFinca,
  opcionesDeLotesDeManga,
  queFaltaParaAbrirManga,
  queFaltaParaBuscarAnimales,
} from './edicion-de-manga';

describe('abrir la manga', () => {
  it('parte con hoy y el responsable, y pide la finca', () => {
    const edicion = edicionDeMangaNueva('Ana Pérez', '2026-12-01');
    expect(edicion).toMatchObject({ fecha: '2026-12-01', responsable: 'Ana Pérez', loteId: null });
    expect(queFaltaParaAbrirManga(edicion)).toMatch(/finca/);
    expect(datosDeJornada(edicion)).toBeNull();
  });

  it('pide quién la hace', () => {
    const edicion = { ...edicionDeMangaNueva('  ', '2026-12-01'), localidadId: 'f1' };
    expect(queFaltaParaAbrirManga(edicion)).toMatch(/quién/);
  });

  it('con todo arma una jornada de pesaje', () => {
    const edicion = { ...edicionDeMangaNueva(' Ana ', '2026-12-01'), localidadId: 'f1', loteId: 'l1' };
    expect(datosDeJornada(edicion)).toEqual({
      fecha: '2026-12-01',
      localidadId: 'f1',
      loteId: 'l1',
      actividad: 'pesaje',
      responsable: 'Ana',
      observaciones: null,
    });
  });

  it('la misma preparación abre una jornada de sanidad', () => {
    const edicion = { ...edicionDeMangaNueva('Ana', '2026-12-01', 'sanidad'), localidadId: 'f1' };
    expect(datosDeJornada(edicion)?.actividad).toBe('sanidad');
  });
});

describe('la actividad de la manga', () => {
  it('abre la jornada de la actividad elegida', () => {
    const edicion = { ...edicionDeMangaNueva('Ana', '2026-12-01', 'palpacion'), localidadId: 'f1' };
    expect(datosDeJornada(edicion)).toMatchObject({ actividad: 'palpacion', localidadId: 'f1', loteId: null });
  });
});

describe('lotes de la manga', () => {
  const lotes = [
    { id: '1', nombre: 'Toretes', cabezas: 20, localidadId: 'f1', estado: 'abierto' as const },
    { id: '2', nombre: 'Becerras', cabezas: 12, localidadId: 'f1', estado: 'abierto' as const },
    { id: '3', nombre: 'Viejo', cabezas: 0, localidadId: 'f1', estado: 'cerrado' as const },
    { id: '4', nombre: 'Otra finca', cabezas: 5, localidadId: 'f2', estado: 'abierto' as const },
  ];

  it('solo los abiertos de la finca elegida', () => {
    expect(lotesDeLaFinca(lotes, 'f1').map((l) => l.id)).toEqual(['1', '2']);
    expect(lotesDeLaFinca(lotes, null).map((l) => l.id)).toEqual(['1', '2', '4']);
  });

  it('las opciones van por nombre y con las cabezas', () => {
    const opciones = opcionesDeLotesDeManga(lotesDeLaFinca(lotes, 'f1'));
    expect(opciones.map((o) => o.texto)).toEqual(['Sin lote (buscar por arete)', 'Becerras (12)', 'Toretes (20)']);
    expect(opciones[0]?.valor).toBeNull();
  });
});

describe('permisos para buscar animales en la manga', () => {
  it('con «Ver animales» no falta nada', () => {
    expect(queFaltaParaBuscarAnimales({ animales: true, lotes: false }, null)).toBe('');
  });

  it('sin animales ni lotes dice qué pedir', () => {
    expect(queFaltaParaBuscarAnimales({ animales: false, lotes: false }, null)).toMatch(/Ver animales.*Ver lotes/);
  });

  it('sin animales pero con lotes exige elegir lote', () => {
    expect(queFaltaParaBuscarAnimales({ animales: false, lotes: true }, null)).toMatch(/Elija un lote/);
    expect(queFaltaParaBuscarAnimales({ animales: false, lotes: true }, 'l1')).toBe('');
  });
});
