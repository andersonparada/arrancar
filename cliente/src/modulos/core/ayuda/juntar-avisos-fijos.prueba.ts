import { describe, expect, it } from 'vitest';
import type { DefinicionModuloCliente, PasoDeGuia } from '../tipos';
import { avanceComoMapa, juntarPasos } from './juntar-pasos';

const paso = (clave: string, orden: number, extra: Partial<PasoDeGuia> = {}): PasoDeGuia => ({
  clave,
  clavesDelServidor: [clave],
  grupo: 'configurar-empresa',
  orden,
  tipo: 'automatico',
  titulo: clave,
  porQue: 'porque sí',
  ...extra,
});

const modulo = (clave: string, primerosPasos: PasoDeGuia[]): DefinicionModuloCliente => ({
  clave,
  rutas: [],
  menu: [{ clave, titulo: clave, icono: {} as never, entradas: [] }],
  primerosPasos,
});

const MODULOS = [
  modulo('empresas', [
    paso('empresas.datos', 100),
    paso('empresas.sin-regimen', 200, {
      tipo: 'informativo',
      fijo: true,
      clavesDelServidor: undefined,
      sinModulo: 'libro-de-compras',
      conAlgunModulo: ['inventarios'],
    }),
  ]),
  modulo('libro-de-compras', [paso('libro.fiscal', 200), paso('libro.vigente', 250, { tipo: 'aviso' })]),
  modulo('inventarios', []),
];

const grupoCon = (activos: string[], avance: [string, boolean][]) =>
  juntarPasos(MODULOS, {
    puede: () => true,
    moduloActivo: (c) => activos.includes(c),
    empresaId: 'e-1',
    avance: avanceComoMapa(avance.map(([clave, hecho]) => ({ clave, hecho }))),
    estado: { ocultos: ['configurar-empresa'], omitidos: [], conocidos: [] },
    contacto: undefined,
    nombresDeModulos: [],
  })[0];

describe('los avisos fiscales no se pliegan ni se ocultan con su grupo', () => {
  it('P3 queda visible aparte aunque los pasos con casilla estén hechos y el grupo oculto', () => {
    const grupo = grupoCon(['empresas', 'inventarios'], [['empresas.datos', true]]);
    expect(grupo).toMatchObject({ lista: true, listos: 1, total: 1 });
    expect(grupo?.avisos.map((a) => a.clave)).toEqual(['empresas.sin-regimen']);
    expect(grupo?.pasos.map((p) => p.clave)).not.toContain('empresas.sin-regimen');
  });

  it('P6 con «hecho: false» y el grupo completo sigue visible aparte', () => {
    const avance: [string, boolean][] = [
      ['empresas.datos', true],
      ['libro.fiscal', true],
      ['libro.vigente', false],
    ];
    const grupo = grupoCon(['empresas', 'libro-de-compras'], avance);
    expect(grupo?.lista).toBe(true);
    expect(grupo?.avisos.map((a) => a.clave)).toEqual(['libro.vigente']);
  });

  it('sin avisos y con todo hecho no hay nada que mostrar aparte', () => {
    const avance: [string, boolean][] = [
      ['empresas.datos', true],
      ['libro.fiscal', true],
      ['libro.vigente', true],
    ];
    expect(grupoCon(['empresas', 'libro-de-compras'], avance)).toMatchObject({ lista: true, avisos: [] });
  });
});
