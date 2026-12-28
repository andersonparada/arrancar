/** El asueto frente a un goce: el de dentro lo paga la planilla de vacaciones; el pegado, la ordinaria (CT arts. 127 y 129). */
import { describe, expect, it } from 'vitest';
import { sumarDias } from '../periodos-de-planilla.js';
import { asuetoDe } from './dia-de-descanso.soporte.js';
import {
  asignadoDe,
  CONDICION_DE_JORNAL,
  CONDICION_DE_SUELDO,
  diasDeJornal,
  entradaDeJornalero,
  montoDe,
  reciboDe,
  tramoDe,
} from './entrada-de-ejemplo.soporte.js';
import type { CondicionDeCalculo, EntradaDeCalculo } from './entrada.js';
import { fraccion, type Fraccion } from './fraccion.js';

const SEMANA_SIGUIENTE = { desde: '2026-03-09', hasta: '2026-03-15' };

const goce = (desde: string, dias: number, diario: Fraccion = fraccion(12_800)) =>
  new Map(Array.from({ length: dias }, (_, i) => [sumarDias(desde, i), diario]));

const entrada = (
  cambios: Partial<EntradaDeCalculo>,
  condicion: CondicionDeCalculo = CONDICION_DE_JORNAL,
): EntradaDeCalculo =>
  entradaDeJornalero({
    periodo: SEMANA_SIGUIENTE,
    tramos: [tramoDe(SEMANA_SIGUIENTE, condicion, [asignadoDe('jornal')])],
    novedades: diasDeJornal(1, '2026-03-10'),
    asuetos: [asuetoDe('2026-03-09')],
    ...cambios,
  });

describe('el asueto y el goce', () => {
  it('el que cae dentro del goce no lo paga la ordinaria', () => {
    const recibo = reciboDe(entrada({ goces: goce('2026-03-09', 1) }));

    expect(montoDe(recibo, 'ASUETO')).toBe(0);
  });

  it('el pegado al goce, sin trabajo la semana anterior, se paga con el diario del goce', () => {
    const recibo = reciboDe(entrada({ goces: goce('2026-03-02', 7) }));

    expect(montoDe(recibo, 'ASUETO')).toBe(12_800);
  });

  it('sin goce, ese asueto se paga con el jornal de la condición', () => {
    expect(montoDe(reciboDe(entrada({})), 'ASUETO')).toBe(11_000);
  });

  it('a destajo puro el pegado al goce no queda en cero', () => {
    const destajo = {
      ...CONDICION_DE_JORNAL,
      tipoDePago: 'destajo' as const,
      salarioBase: null,
      unidadDelSalario: null,
    };
    const datos = entrada({ goces: goce('2026-03-02', 7), novedades: [] }, destajo);
    const sinTarifa = { ...datos, tramos: [tramoDe(SEMANA_SIGUIENTE, destajo, [])] };

    expect(montoDe(reciboDe(sinTarifa), 'ASUETO')).toBe(12_800);
  });

  it('a sueldo el diario del goce llega en cero y el asueto sigue incluido en el sueldo', () => {
    const datos = entrada({ goces: goce('2026-03-02', 7, fraccion(0)), novedades: [] }, CONDICION_DE_SUELDO);
    const aSueldo = {
      ...datos,
      tramos: [tramoDe(SEMANA_SIGUIENTE, CONDICION_DE_SUELDO, [asignadoDe('sueldo_ordinario')])],
    };

    expect(montoDe(reciboDe(aSueldo), 'ASUETO')).toBe(0);
  });
});
