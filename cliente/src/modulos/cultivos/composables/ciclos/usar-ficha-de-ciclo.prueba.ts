import { ref } from 'vue';
import { describe, expect, it, vi } from 'vitest';
import { pestanasDeCiclo, usarFichaDeCiclo } from './usar-ficha-de-ciclo';

const recargas = vi.hoisted(() => ({
  ficha: vi.fn(),
  costos: vi.fn(),
  presupuesto: vi.fn(),
  alDividir: [] as (() => Promise<void>)[],
}));

vi.mock('@/modulos/core/almacenes/sesion', () => ({ usarSesion: () => ({ puede: () => true }) }));
vi.mock('@/modulos/core/composables/usar-carga', () => ({
  usarCarga: () => ({ datos: ref(null), cargando: ref(false), fallo: ref(null), cargar: recargas.ficha }),
}));
vi.mock('../carga-inicial/usar-saldo-inicial', () => ({ usarSaldoInicial: () => null }));
vi.mock('../../servicios/ciclos.api', () => ({ apiCiclos: {} }));
vi.mock('../aplicaciones/usar-aplicaciones', () => ({ usarAplicaciones: () => ({}) }));
vi.mock('../cosechas/usar-cosechas', () => ({ usarCosechas: () => ({}) }));
vi.mock('../perdidas/usar-perdidas', () => ({ usarPerdidas: () => ({}) }));
vi.mock('../labores/usar-labores', () => ({ usarLabores: () => ({}) }));
vi.mock('./usar-acciones-de-ciclo', () => ({ usarAccionesDeCiclo: () => ({}) }));
vi.mock('../cierres/usar-cierre-de-ciclo', () => ({ usarAccionesDeCierre: () => ({}) }));
vi.mock('../cierres/usar-cierre-vigente', () => ({ usarCierreVigente: () => ({}) }));
vi.mock('../labores/usar-costos-del-ciclo', () => ({ usarCostosDelCiclo: () => ({ cargar: recargas.costos }) }));
vi.mock('../presupuesto/usar-presupuesto', () => ({ usarPresupuesto: () => ({ cargar: recargas.presupuesto }) }));
vi.mock('../divisiones/usar-divisiones', () => ({
  usarDivisiones: (_id: string, _ciclo: unknown, recargar: () => Promise<void>) => {
    recargas.alDividir.push(recargar);
    return {};
  },
}));

describe('usarFichaDeCiclo', () => {
  it('al dividir o deshacer recarga también los costos y el presupuesto', async () => {
    usarFichaDeCiclo('c1');
    await recargas.alDividir[0]!();
    expect(recargas.ficha).toHaveBeenCalledTimes(1);
    expect(recargas.costos).toHaveBeenCalledTimes(1);
    expect(recargas.presupuesto).toHaveBeenCalledTimes(1);
  });

  it('la pestaña Cierre solo aparece con un ciclo cerrado que el usuario puede ver con costos', () => {
    const base = { veCostos: true, veLabores: false, veAplicaciones: false, veCosechas: false, vePerdidas: false };
    expect(pestanasDeCiclo({ ...base, veCierre: true }).map((p) => p.clave)).toContain('cierre');
    expect(pestanasDeCiclo(base).map((p) => p.clave)).not.toContain('cierre');
  });

  it('la pestaña «Ya gastado» va junto al resumen y solo cuando hay algo que ver o anotar', () => {
    const base = { veCostos: true, veLabores: true, veAplicaciones: false, veCosechas: false, vePerdidas: false };
    expect(pestanasDeCiclo({ ...base, veGastado: true })[1]).toEqual({ clave: 'gastado', texto: 'Ya gastado' });
    expect(pestanasDeCiclo(base).map((p) => p.clave)).not.toContain('gastado');
  });
});
