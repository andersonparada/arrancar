import { describe, expect, it } from 'vitest';
import { DineroGuardadoEnMemoria } from '../../../pruebas/dobles-de-depositos.js';
import { leerElDineroGuardado } from './armar-dinero-guardado.js';
import { armarReporteDeDirectos } from './armar-reporte-de-directos.js';
import { BASE, RANGO, SIN_SALDO } from './reporte-de-directos.soporte.js';

const avisosCon = async (efectivoCentavos: number) => {
  const dinero = new DineroGuardadoEnMemoria();
  dinero.saldosAl = async () => ({ efectivoCentavos, chequesCentavos: 0 });
  return (await leerElDineroGuardado(dinero, RANGO)).avisos;
};

describe('aviso del saldo de efectivo negativo', () => {
  it('sale con el monto cuando el saldo único queda negativo', async () => {
    expect(await avisosCon(-50_000)).toContain(
      'Se devolvió Q 500.00 más de lo que había guardado: cuente el dinero guardado.',
    );
  });

  it('no sale si las ventas de contado cubren lo que el auxiliar de recibos tiene en negativo', async () => {
    const recibos = armarReporteDeDirectos(RANGO, {
      ...BASE,
      filas: [],
      alFinal: { ...SIN_SALDO, porDepositarCentavos: -20_000 },
    });

    expect([...recibos.avisos, ...(await avisosCon(55_000))]).not.toContainEqual(
      expect.stringContaining('más de lo que'),
    );
  });
});
