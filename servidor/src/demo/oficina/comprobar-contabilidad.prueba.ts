import { describe, expect, it } from 'vitest';
import type { ClienteDeDemo } from '../cliente.js';
import { Diferencias } from '../comparar.js';
import { comprobarSinNoCorriente } from './comprobar-contabilidad.js';

async function diferenciasCon(activo: string, pasivo: string): Promise<string[]> {
  const secciones = [
    { clave: 'activo_no_corriente', nombre: 'Activo no corriente', actual: activo },
    { clave: 'pasivo_no_corriente', nombre: 'Pasivo no corriente', actual: pasivo },
  ];
  const cliente = { get: () => Promise.resolve({ secciones }) } as unknown as ClienteDeDemo;
  const diferencias = new Diferencias('B');
  await comprobarSinNoCorriente({ cliente, diferencias }, '2026-12-31');
  return diferencias.lista;
}

describe('la comprobación de lo no corriente', () => {
  it('pasa en cero y dice qué sección trae saldo', async () => {
    await expect(diferenciasCon('0.00', '0.00')).resolves.toEqual([]);
    await expect(diferenciasCon('46440.00', '9440.00')).resolves.toEqual([
      'B: Activo no corriente al 2026-12-31: hay 46440.00 y se esperaba 0.00.',
      'B: Pasivo no corriente al 2026-12-31: hay 9440.00 y se esperaba 0.00.',
    ]);
  });
});
