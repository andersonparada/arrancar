import { describe, expect, it } from 'vitest';
import { indemnizacionSeLibera, type TerminacionDeLaRelacion } from './indemnizacion-en-la-terminacion.js';

const terminacion = (cambios: Partial<TerminacionDeLaRelacion>): TerminacionDeLaRelacion => ({
  causaDeFin: 'renuncia',
  tipoDeContrato: 'indefinido',
  formaCadena: false,
  laPlanillaLaPaga: false,
  indemnizaEnTodaTerminacion: false,
  ...cambios,
});

describe('indemnizacionSeLibera', () => {
  it('la renuncia libera (CT art. 83)', () => {
    expect(indemnizacionSeLibera(terminacion({}))).toBe(true);
  });

  it('el fin de un plazo fijo que no forma cadena libera; si forma cadena se retiene (CT art. 26)', () => {
    const plazo = { causaDeFin: 'fin_de_plazo_u_obra', tipoDeContrato: 'plazo_fijo' as const };

    expect(indemnizacionSeLibera(terminacion(plazo))).toBe(true);
    expect(indemnizacionSeLibera(terminacion({ ...plazo, formaCadena: true }))).toBe(false);
  });

  it.each(['despido_injustificado', 'despido_justificado', 'mutuo_acuerdo', 'fallecimiento', 'otra'])(
    '%s retiene la indemnización',
    (causaDeFin) => {
      expect(indemnizacionSeLibera(terminacion({ causaDeFin }))).toBe(false);
    },
  );

  it('un despido sin causa se libera solo si la misma planilla paga la indemnización', () => {
    expect(indemnizacionSeLibera(terminacion({ causaDeFin: 'despido_injustificado', laPlanillaLaPaga: true }))).toBe(
      true,
    );
  });

  it('la empresa que indemniza siempre nunca la libera', () => {
    expect(indemnizacionSeLibera(terminacion({ indemnizaEnTodaTerminacion: true, laPlanillaLaPaga: true }))).toBe(
      false,
    );
  });
});
