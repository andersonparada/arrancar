import { describe, expect, it } from 'vitest';
import { areaLibre, areaOcupada, seTraslapan, type OcupacionDeParcela } from './area-disponible.js';

const ocupacion = (cambios: Partial<OcupacionDeParcela> = {}): OcupacionDeParcela => ({
  cicloId: 'c1',
  desde: '2026-05-01',
  hasta: '2026-10-31',
  areaCentesimas: 100_000,
  asociado: false,
  ...cambios,
});

describe('seTraslapan', () => {
  it('cuenta el día de borde como traslape', () => {
    expect(seTraslapan({ desde: '2026-01-01', hasta: '2026-05-01' }, { desde: '2026-05-01', hasta: null })).toBe(true);
  });

  it('no se traslapan si uno termina antes de que empiece el otro', () => {
    expect(
      seTraslapan({ desde: '2026-01-01', hasta: '2026-04-30' }, { desde: '2026-05-01', hasta: '2026-08-01' }),
    ).toBe(false);
  });

  it('un rango abierto choca con todo lo posterior a su inicio', () => {
    expect(seTraslapan({ desde: '2026-01-01', hasta: null }, { desde: '2030-01-01', hasta: '2030-02-01' })).toBe(true);
  });
});

describe('areaOcupada y areaLibre', () => {
  const rango = { desde: '2026-08-01', hasta: '2026-12-31' };

  it('suma los ciclos que se traslapan y deja fuera los que no', () => {
    const ocupaciones = [ocupacion(), ocupacion({ cicloId: 'c2', desde: '2025-01-01', hasta: '2025-06-01' })];

    expect(areaOcupada(ocupaciones, rango)).toBe(100_000);
    expect(areaLibre(250_000, ocupaciones, rango)).toBe(150_000);
  });

  it('no suma entre sí las siembras en relevo: toma la mayor ocupación simultánea', () => {
    const relevo = [
      ocupacion({ hasta: '2026-08-31' }),
      ocupacion({ cicloId: 'c2', desde: '2026-09-01', areaCentesimas: 80_000 }),
    ];

    expect(areaOcupada(relevo, rango)).toBe(100_000);
    expect(areaOcupada([...relevo, ocupacion({ cicloId: 'c3', desde: '2026-10-01' })], rango)).toBe(180_000);
  });

  it('un ciclo asociado no suma', () => {
    expect(areaOcupada([ocupacion({ asociado: true })], rango)).toBe(0);
  });

  it('queda negativa cuando ya no cabe', () => {
    expect(areaLibre(50_000, [ocupacion()], rango)).toBe(-50_000);
  });
});
