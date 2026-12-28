import { describe, expect, it } from 'vitest';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { DevengoDeLaProvisionDePlanillas } from './devengo-de-la-provision.js';

const operador = { cuentaId: 'c' } as Operador;
const planillas = { buscar: async () => ({ instantanea: () => ({ fechaDeDevengo: '2027-06-27' }) }) as never };
const con = (modulos: string[]) =>
  new DevengoDeLaProvisionDePlanillas(planillas, { activosPara: async () => new Set(modulos) });

describe('DevengoDeLaProvisionDePlanillas', () => {
  it('sin Contabilidad no hay provisión de la que hablar', async () => {
    expect(await con(['planilla']).de(operador, '0e5c1f7a-1111-4222-8333-944455556666')).toBeNull();
  });

  it('con Contabilidad es la fecha de devengo de la planilla', async () => {
    expect(await con(['planilla', 'contabilidad']).de(operador, '0e5c1f7a-1111-4222-8333-944455556666')).toBe(
      '2027-06-27',
    );
  });
});
