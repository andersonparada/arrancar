import { describe, expect, it } from 'vitest';
import type { DeclaracionDeIgss, ResumenDelMes } from './datos-de-declaracion.js';
import {
  DeclaracionDesactualizada,
  DeclaracionEnOtroEstado,
  DeclaracionSinRecibos,
  MesDeDeclaracionFuturo,
  MesDeDeclaracionInvalido,
  MesNoCerrado,
  NumeroDePlanillaIgssInvalido,
} from './errores-de-declaracion.js';
import {
  exigirAlgoQueDeclarar,
  exigirAnulable,
  exigirCifrasVigentes,
  exigirMesCerrado,
  exigirMesDeDeclaracion,
  exigirMesYaEmpezado,
  exigirNumeroDePlanillaIgss,
  exigirPagable,
  exigirPresentable,
  mesCerrado,
  primerDiaDelMesSiguiente,
  totalDeCuotas,
} from './reglas-de-declaracion.js';

const cifras = {
  baseCentavos: 400000,
  laboralCentavos: 19320,
  patronalCentavos: 42680,
  irtraCentavos: 4000,
  intecapCentavos: 4000,
};
const declaracion = {
  ...cifras,
  trabajadores: 1,
  estado: 'preparada',
  ajusteEstimadoCentavos: 0,
  ajusteMaximoCentavos: 0,
} as DeclaracionDeIgss;
const resumen = { ...cifras, trabajadores: 1 } as ResumenDelMes;

describe('el mes de la declaración', () => {
  it('es el primer día de un mes real', () => {
    expect(exigirMesDeDeclaracion('2026-03-01')).toBe('2026-03-01');
    expect(() => exigirMesDeDeclaracion('2026-03-15')).toThrow(MesDeDeclaracionInvalido);
    expect(() => exigirMesDeDeclaracion('2026-02-31')).toThrow(MesDeDeclaracionInvalido);
    expect(() => exigirMesDeDeclaracion('marzo')).toThrow(MesDeDeclaracionInvalido);
  });

  it('no puede ser un mes que todavía no empieza', () => {
    expect(() => exigirMesYaEmpezado('2026-03-01', '2026-03-01')).not.toThrow();
    expect(() => exigirMesYaEmpezado('2026-04-01', '2026-03-31')).toThrow(MesDeDeclaracionFuturo);
  });
});

const sinAjuste = { ajusteCentavos: 0, ajusteMaximoCentavos: 0 };

describe('las cifras de la declaración', () => {
  it('el total es la suma de las cuatro cuotas, sin la base', () => {
    expect(totalDeCuotas(cifras)).toBe(70000);
  });

  it('sin trabajadores que coticen no hay nada que declarar', () => {
    expect(() => exigirAlgoQueDeclarar({ trabajadores: 0 })).toThrow(DeclaracionSinRecibos);
    expect(() => exigirAlgoQueDeclarar({ trabajadores: 3 })).not.toThrow();
  });

  it('lo preparado debe seguir igual al presentar', () => {
    expect(() => exigirCifrasVigentes(declaracion, resumen, sinAjuste)).not.toThrow();
    expect(() => exigirCifrasVigentes(declaracion, { ...resumen, patronalCentavos: 1 }, sinAjuste)).toThrow(
      DeclaracionDesactualizada,
    );
    expect(() => exigirCifrasVigentes(declaracion, { ...resumen, trabajadores: 2 }, sinAjuste)).toThrow(
      DeclaracionDesactualizada,
    );
  });
});

describe('el número de la planilla del IGSS', () => {
  it('se limpia y pide de 3 a 30 caracteres', () => {
    expect(exigirNumeroDePlanillaIgss('  PL-2026-03  ')).toBe('PL-2026-03');
    expect(() => exigirNumeroDePlanillaIgss('ab')).toThrow(NumeroDePlanillaIgssInvalido);
    expect(() => exigirNumeroDePlanillaIgss(undefined)).toThrow(NumeroDePlanillaIgssInvalido);
    expect(() => exigirNumeroDePlanillaIgss('x'.repeat(31))).toThrow(NumeroDePlanillaIgssInvalido);
  });
});

describe('los estados', () => {
  const en = (estado: DeclaracionDeIgss['estado']) => ({ estado });

  it('solo una preparada se presenta y solo una presentada se paga', () => {
    expect(() => exigirPresentable(en('preparada'))).not.toThrow();
    for (const otro of ['presentada', 'pagada', 'anulada'] as const) {
      expect(() => exigirPresentable(en(otro))).toThrow(DeclaracionEnOtroEstado);
    }
    expect(() => exigirPagable(en('presentada'))).not.toThrow();
    for (const otro of ['preparada', 'pagada', 'anulada'] as const) {
      expect(() => exigirPagable(en(otro))).toThrow(DeclaracionEnOtroEstado);
    }
  });

  it('se anula en cualquier estado menos anulada', () => {
    for (const estado of ['preparada', 'presentada', 'pagada'] as const) {
      expect(() => exigirAnulable(en(estado))).not.toThrow();
    }
    expect(() => exigirAnulable(en('anulada'))).toThrow(DeclaracionEnOtroEstado);
  });
});

describe('el mes vencido del IGSS', () => {
  it('el primer día del mes siguiente cruza el año', () => {
    expect(primerDiaDelMesSiguiente('2026-12-01')).toBe('2027-01-01');
    expect(primerDiaDelMesSiguiente('2026-02-01')).toBe('2026-03-01');
  });

  it('el 15 de diciembre diciembre no está cerrado; el 2 de enero sí', () => {
    expect(mesCerrado('2026-12-01', '2026-12-15')).toBe(false);
    expect(mesCerrado('2026-12-01', '2026-12-31')).toBe(false);
    expect(mesCerrado('2026-12-01', '2027-01-01')).toBe(true);
  });

  it('rechaza hoy dentro del mes y una fecha anterior al cierre', () => {
    expect(() => exigirMesCerrado('2026-12-01', { hoy: '2026-12-15' })).toThrow(MesNoCerrado);
    expect(() => exigirMesCerrado('2026-12-01', { hoy: '2027-01-02', fecha: '2026-12-31' })).toThrow(MesNoCerrado);
    expect(() => exigirMesCerrado('2026-12-01', { hoy: '2027-01-02', fecha: '2027-01-02' })).not.toThrow();
  });
});
