import { describe, expect, it } from 'vitest';
import { conAsuetoDistinto } from './asuetos-de-comision-por-recalcular.js';

const asueto = (trabajadorId: string, monto: number, fecha = '2027-06-30') => ({ trabajadorId, fecha, monto });

describe('el asueto que cambió desde que se calculó (PL-COM-d)', () => {
  it('nombra a quien hoy le sale de más, de menos, le falta o le sobra', () => {
    const guardados = [asueto('igual', 100), asueto('menos', 100), asueto('sobra', 100)];
    const deHoy = [asueto('igual', 100), asueto('menos', 150), asueto('falta', 100)];

    expect(conAsuetoDistinto(guardados, deHoy).sort()).toEqual(['falta', 'menos', 'sobra']);
  });

  it('compara la suma de cada fecha, no línea por línea', () => {
    const guardados = [asueto('ana', 60), asueto('ana', 40)];

    expect(conAsuetoDistinto(guardados, [asueto('ana', 100)])).toEqual([]);
    expect(conAsuetoDistinto(guardados, [asueto('ana', 100, '2027-09-15')])).toEqual(['ana']);
  });
});
