import { describe, expect, it } from 'vitest';
import { operadorDePrueba } from '../../core/compartido/pruebas/dobles-compartidos.js';
import { ComplementosAlDia } from './complementos-al-dia.js';

const goce = {
  novedadId: 'n',
  trabajadorId: 't',
  primerDia: '2027-03-02',
  ultimoDia: '2027-03-03',
  pago: 'con_su_sueldo' as const,
};

const conMedida = (hoy: number, calculado: number | null) =>
  new ComplementosAlDia({
    goces: {
      completadosEn: async () => [goce],
      complementosMedidosEn: async () => new Map(calculado === null ? [] : [['n', calculado]]),
    },
    medidor: { medir: async () => ({ monto: hoy, avisos: [] }) },
    historial: { nombres: async () => new Map([['t', 'Juana Pérez']]) },
  }).exigir(operadorDePrueba(), 'p');

describe('el complemento al aprobar', () => {
  it('deja aprobar si el monto sigue igual', async () => {
    await expect(conMedida(15_000, 15_000)).resolves.toBeUndefined();
  });

  it('pide recalcular si el monto cambió o ya no hay línea, y dice de quién', async () => {
    await expect(conMedida(13_000, 15_000)).rejects.toMatchObject({ codigo: 'complemento_por_recalcular' });
    await expect(conMedida(15_000, null)).rejects.toThrow('Juana Pérez');
  });
});
