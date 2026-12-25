import { describe, expect, it } from 'vitest';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ParametroSinVigencia } from '../../../dominio/errores.js';
import { PrestacionesQueSeProvisionan } from './prestaciones-que-se-provisionan.js';

const OPERADOR = { cuentaId: 'cuenta', empresaId: 'empresa' } as Operador;

function caso(lleva: boolean, cifra: string | null = '8.3300') {
  return new PrestacionesQueSeProvisionan({
    reserva: { lleva: async () => lleva },
    cifras: {
      parametro: async (clave, fecha) => {
        if (cifra === null) throw new ParametroSinVigencia(clave, fecha);
        return { valor: cifra } as never;
      },
    },
    reloj: { hoy: async () => '2026-12-24' },
  });
}

describe('las prestaciones que la empresa provisiona', () => {
  it('sin reserva son aguinaldo, bono 14 y vacaciones', async () => {
    expect(await caso(false).ejecutar(OPERADOR)).toEqual({ factorDePrestaciones: 2083 });
  });

  it('con reserva suman la cifra vigente de la indemnización', async () => {
    expect(await caso(true).ejecutar(OPERADOR)).toEqual({ factorDePrestaciones: 2916 });
  });

  it('con reserva y sin cifra cargada, solo las de ley', async () => {
    expect(await caso(true, null).ejecutar(OPERADOR)).toEqual({ factorDePrestaciones: 2083 });
  });
});
