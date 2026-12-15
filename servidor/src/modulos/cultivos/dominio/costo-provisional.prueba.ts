import { describe, expect, it } from 'vitest';
import { costoProvisional, type EntradaDeCostoProvisional } from './costo-provisional.js';
import { presupuestoPendiente } from './presupuesto-pendiente.js';

const base: EntradaDeCostoProvisional = {
  modo: 'estimado',
  saldoCentavos: 100_000,
  costoRealCentavos: 80_000,
  presupuestoPendienteCentavos: 50_000,
  produccionEsperada: 1_000_000n,
  cosechadoAntes: 0n,
  cantidad: 200_000n,
};

describe('costoProvisional', () => {
  it('reparte lo que queda más el presupuesto pendiente entre la producción esperada pendiente', () => {
    expect(costoProvisional(base)).toBe(30_000);
  });

  it('un corte posterior usa solo la producción que falta', () => {
    expect(costoProvisional({ ...base, saldoCentavos: 70_000, cosechadoAntes: 500_000n })).toBe(48_000);
  });

  it('sin presupuesto cae al costo acumulado entre lo cosechado hasta la fecha', () => {
    const entrada = { ...base, presupuestoPendienteCentavos: null, cosechadoAntes: 300_000n };

    expect(costoProvisional(entrada)).toBe(32_000);
  });

  it('sin producción esperada también usa el costo acumulado', () => {
    expect(costoProvisional({ ...base, produccionEsperada: null })).toBe(80_000);
  });

  it('sin nada cosechado ni cantidad (cero equivalentes) cuesta cero y no divide entre cero', () => {
    const entrada = { ...base, produccionEsperada: null, cosechadoAntes: 0n, cantidad: 0n };

    expect(costoProvisional(entrada)).toBe(0);
  });

  it('el modo acumulado ignora el presupuesto', () => {
    expect(costoProvisional({ ...base, modo: 'acumulado', cosechadoAntes: 300_000n })).toBe(32_000);
  });

  it('una cosecha que pasa lo esperado ya no tiene producción pendiente y usa el acumulado', () => {
    const entrada = { ...base, cosechadoAntes: 1_000_000n };

    expect(costoProvisional(entrada)).toBe(13_333);
  });

  it('la última cosecha absorbe el saldo y nunca pasa de él', () => {
    const entrada = { ...base, saldoCentavos: 30_000, cosechadoAntes: 800_000n };

    expect(costoProvisional(entrada)).toBe(30_000);
  });

  it('sin nada en proceso el costo es cero', () => {
    expect(costoProvisional({ ...base, saldoCentavos: 0, costoRealCentavos: 0 })).toBe(0);
  });

  it('redondea al centavo más cercano', () => {
    const entrada = {
      ...base,
      saldoCentavos: 100,
      presupuestoPendienteCentavos: 0,
      produccionEsperada: 30_000n,
      cantidad: 10_000n,
    };

    expect(costoProvisional(entrada)).toBe(33);
  });
});

describe('presupuestoPendiente', () => {
  it('es lo que falta del presupuesto total', () => {
    expect(presupuestoPendiente({ totalCentavos: 1000, costoRealCentavos: 400, posteriorCentavos: 100 })).toBe(600);
  });

  it('si lo presupuestado para los meses que siguen es mayor, esa es la cifra', () => {
    expect(presupuestoPendiente({ totalCentavos: 1000, costoRealCentavos: 400, posteriorCentavos: 800 })).toBe(800);
  });

  it('con el costo real pasado del presupuesto quedan solo los meses posteriores', () => {
    expect(presupuestoPendiente({ totalCentavos: 1000, costoRealCentavos: 1200, posteriorCentavos: 300 })).toBe(300);
    expect(presupuestoPendiente({ totalCentavos: 1000, costoRealCentavos: 1200, posteriorCentavos: 0 })).toBe(0);
  });

  it('un ciclo sin presupuesto no tiene pendiente que estimar', () => {
    expect(presupuestoPendiente({ totalCentavos: 0, costoRealCentavos: 400, posteriorCentavos: 0 })).toBeNull();
  });
});
