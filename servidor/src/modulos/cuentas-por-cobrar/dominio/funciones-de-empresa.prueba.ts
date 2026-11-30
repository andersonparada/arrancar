import { describe, expect, it } from 'vitest';
import { CreditoSinCartera } from './errores-de-funciones.js';
import {
  cambiosEntre,
  exigeSegundaPersona,
  exigirCoherencia,
  hayCambios,
  valoresDeSesionDe,
  type FuncionesDeEmpresa,
} from './funciones-de-empresa.js';

const DE_FABRICA: FuncionesDeEmpresa = { caja: false, credito: true, cartera: true, controlDeExistencias: true };

describe('cambios entre dos estados de funciones', () => {
  it('lista lo que se apaga y lo que se enciende', () => {
    const despues = { ...DE_FABRICA, caja: true, controlDeExistencias: false };

    expect(cambiosEntre(DE_FABRICA, despues)).toEqual({ apaga: ['controlDeExistencias'], enciende: ['caja'] });
  });

  it('sin diferencias no hay cambios', () => {
    expect(hayCambios(cambiosEntre(DE_FABRICA, { ...DE_FABRICA }))).toBe(false);
  });

  it('solo apagar caja o existencias pide segunda persona; encender o apagar lo demás, no', () => {
    const apagarCaja = cambiosEntre({ ...DE_FABRICA, caja: true }, DE_FABRICA);
    const apagarExistencias = cambiosEntre(DE_FABRICA, { ...DE_FABRICA, controlDeExistencias: false });
    const apagarCredito = cambiosEntre(DE_FABRICA, { ...DE_FABRICA, credito: false });
    const encenderCaja = cambiosEntre(DE_FABRICA, { ...DE_FABRICA, caja: true });

    expect(exigeSegundaPersona(apagarCaja)).toBe(true);
    expect(exigeSegundaPersona(apagarExistencias)).toBe(true);
    expect(exigeSegundaPersona(apagarCredito)).toBe(false);
    expect(exigeSegundaPersona(encenderCaja)).toBe(false);
  });
});

describe('coherencia entre crédito y cartera', () => {
  it('el crédito sin cartera se rechaza', () => {
    expect(() => exigirCoherencia({ ...DE_FABRICA, cartera: false })).toThrow(CreditoSinCartera);
  });

  it('se pueden apagar los dos juntos o solo el crédito', () => {
    expect(() => exigirCoherencia({ ...DE_FABRICA, credito: false, cartera: false })).not.toThrow();
    expect(() => exigirCoherencia({ ...DE_FABRICA, credito: false })).not.toThrow();
  });
});

describe('valores que recibe la sesión', () => {
  it('usa las claves cuentas-por-cobrar.funciones.<función>', () => {
    expect(valoresDeSesionDe(DE_FABRICA)).toEqual({
      'cuentas-por-cobrar.funciones.caja': false,
      'cuentas-por-cobrar.funciones.credito': true,
      'cuentas-por-cobrar.funciones.cartera': true,
      'cuentas-por-cobrar.funciones.control_de_existencias': true,
    });
  });
});
