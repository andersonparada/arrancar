import { describe, expect, it } from 'vitest';
import { operador } from '../../../pruebas/escenario-de-impresion.soporte.js';
import { LectorDeLibrosDeLaContabilidad, type CasosDeUsoDeLectura } from './lector-de-libros.js';

/** Los casos de uso de lectura guardan con qué se les pidió y devuelven lo mínimo. */
function lectorConEspias() {
  const pedidos: Record<string, unknown[]> = { mayor: [], patrimonio: [], balance: [] };
  const casos = {
    mayor: {
      ejecutar: async (_o: unknown, filtro: unknown) => (pedidos.mayor!.push(filtro), { total: 0, cuentas: [] }),
    },
    patrimonio: { ejecutar: async (_o: unknown, filtro: unknown) => (pedidos.patrimonio!.push(filtro), {}) },
    balance: { ejecutar: async (_o: unknown, filtro: unknown) => (pedidos.balance!.push(filtro), {}) },
    resultados: { ejecutar: async () => ({}) },
    flujo: { ejecutar: async () => ({}) },
    preferencias: { omitirRubrosEnCero: async () => true },
  } as unknown as CasosDeUsoDeLectura;
  return { lector: new LectorDeLibrosDeLaContabilidad(casos), pedidos };
}

describe('LectorDeLibrosDeLaContabilidad', () => {
  it('los estados financieros de los meses 1 a 6 cortan el patrimonio al 30 de junio, igual que el balance', async () => {
    const { lector, pedidos } = lectorConEspias();

    await lector.estados(operador, { ejercicio: 2026, desdeMes: 1, hastaMes: 6 });

    expect(pedidos.balance).toEqual([{ corte: '2026-06-30' }]);
    expect(pedidos.patrimonio).toEqual([{ ejercicio: 2026, hasta: '2026-06-30' }]);
  });

  it('el Mayor se pide por período: el 13 no se mezcla con diciembre', async () => {
    const { lector, pedidos } = lectorConEspias();

    await lector.mayor(operador, { ejercicio: 2026, desdeMes: 1, hastaMes: 12 });
    await lector.mayor(operador, { ejercicio: 2026, desdeMes: 13, hastaMes: 13 });
    await lector.mayor(operador, { ejercicio: 2026, desdeMes: 12, hastaMes: 13 });

    expect(pedidos.mayor!.map((p) => (p as { porPeriodo: unknown }).porPeriodo)).toEqual([
      { desdeEsCierre: false, hastaEsCierre: false },
      { desdeEsCierre: true, hastaEsCierre: true },
      { desdeEsCierre: false, hastaEsCierre: true },
    ]);
  });
});
