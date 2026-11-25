import { describe, expect, it } from 'vitest';
import { UsosTraslapados } from './errores-de-uso.js';
import { exigirSinTraslape, seTraslapan, usoAnteriorA, usoPorCerrarAlAbrir, vispera } from './periodos-de-uso.js';

const periodo = (id: string, desde: string, hasta: string | null) => ({ id, desde, hasta });

describe('traslape de períodos', () => {
  it('los extremos cuentan: terminar el día en que otro empieza es traslape', () => {
    expect(seTraslapan(periodo('a', '2026-01-01', '2026-03-31'), periodo('b', '2026-03-31', null))).toBe(true);
    expect(seTraslapan(periodo('a', '2026-01-01', '2026-03-30'), periodo('b', '2026-03-31', null))).toBe(false);
  });

  it('un período abierto choca con todo lo que llegue después de su inicio', () => {
    expect(seTraslapan(periodo('a', '2026-01-01', null), periodo('b', '2030-01-01', '2030-02-01'))).toBe(true);
    expect(seTraslapan(periodo('a', '2026-01-01', null), periodo('b', '2020-01-01', '2025-12-31'))).toBe(false);
  });

  it('un período no choca consigo mismo', () => {
    const uno = periodo('a', '2026-01-01', null);

    expect(() => exigirSinTraslape(uno, [uno])).not.toThrow();
    expect(() => exigirSinTraslape(periodo('b', '2026-02-01', '2026-02-10'), [uno])).toThrow(UsosTraslapados);
  });
});

describe('abrir un uso', () => {
  it('cierra el vigente la víspera, incluso al cambiar de mes o de año', () => {
    expect(vispera('2026-03-01')).toBe('2026-02-28');
    expect(vispera('2024-03-01')).toBe('2024-02-29');
    expect(vispera('2026-01-01')).toBe('2025-12-31');
  });

  it('el vigente que empezó el mismo día o después no se puede cerrar', () => {
    const vigente = periodo('a', '2026-03-01', null);

    expect(usoPorCerrarAlAbrir({ desde: '2026-03-02', hasta: null }, [vigente])).toBe(vigente);
    expect(() => usoPorCerrarAlAbrir({ desde: '2026-03-01', hasta: null }, [vigente])).toThrow(UsosTraslapados);
    expect(() => usoPorCerrarAlAbrir({ desde: '2026-02-01', hasta: null }, [vigente])).toThrow(UsosTraslapados);
  });

  it('un período histórico no cierra nada y sin vigente tampoco', () => {
    expect(
      usoPorCerrarAlAbrir({ desde: '2020-01-01', hasta: '2020-12-31' }, [periodo('a', '2026-03-01', null)]),
    ).toBeNull();
    expect(
      usoPorCerrarAlAbrir({ desde: '2026-01-01', hasta: null }, [periodo('a', '2025-01-01', '2025-12-31')]),
    ).toBeNull();
  });

  it('el uso anterior es el que empezó más tarde sin pasar de la fecha', () => {
    const usos = [periodo('a', '2024-01-01', '2024-12-31'), periodo('b', '2025-01-01', '2025-12-31')];

    expect(usoAnteriorA('2026-01-01', usos)?.id).toBe('b');
    expect(usoAnteriorA('2025-01-01', usos)?.id).toBe('a');
    expect(usoAnteriorA('2024-01-01', usos)).toBeNull();
  });
});
