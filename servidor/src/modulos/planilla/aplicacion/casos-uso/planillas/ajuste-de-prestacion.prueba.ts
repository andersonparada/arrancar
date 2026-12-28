import { describe, expect, it } from 'vitest';
import { PeriodoDePrestacionAbierto } from '../../../dominio/bono-14.js';
import { exigirPrestacionCerrada } from './ajuste-de-prestacion.js';

const aprobar = (hoy: string, tipo: 'bono_14' | 'ordinaria') =>
  exigirPrestacionCerrada(
    { reloj: { hoy: async () => hoy } as never },
    {} as never,
    { tipo, periodoDePrestacion: tipo === 'bono_14' ? '2026-07-01' : null } as never,
  );

describe('aprobar la planilla de una prestación', () => {
  it('con el período abierto no se puede', async () => {
    await expect(aprobar('2027-06-30', 'bono_14')).rejects.toThrow(PeriodoDePrestacionAbierto);
    await expect(aprobar('2027-07-01', 'bono_14')).resolves.toBeUndefined();
  });

  it('las demás planillas no miran el período', async () => {
    await expect(aprobar('2027-06-30', 'ordinaria')).resolves.toBeUndefined();
  });
});
