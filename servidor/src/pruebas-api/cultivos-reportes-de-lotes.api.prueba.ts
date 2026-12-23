/**
 * CU-10: los reportes que leen Inventarios y Ventas y cobros por el lote del ciclo (balance de producción, salidas sin
 * documento, ventas de control sin regularizar y rentabilidad), con una venta real de lo cosechado.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { armarEscenarioDeLotes, type EscenarioDeLotes } from './soporte/escenario-de-lotes-vendidos.js';
import { salida } from './soporte/escenario-de-kardex.js';
import { leerReporte } from './soporte/escenario-de-reportes-de-cultivos.js';

vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-10T18:00:00Z') });
afterAll(() => vi.useRealTimers());

const entorno = usarEntornoApi();
let x: EscenarioDeLotes;
let propietario: ClienteApi;

beforeAll(async () => {
  x = await armarEscenarioDeLotes(entorno, 'Reportes de lotes');
  propietario = x.propietario;
  const gasto = await salida(
    propietario,
    { referencias: x.referencias },
    {
      bodegaId: x.bodegaId,
      fecha: '2026-10-10',
      renglones: [{ articuloId: x.maizId, cantidad: '5', loteId: x.loteId }],
    },
  );
  expect(gasto.estado, JSON.stringify(gasto.cuerpo)).toBe(201);
});

const reporte = (clave: string) => leerReporte(clave, propietario);

describe('reportes por el lote del ciclo', () => {
  it('el balance de producción cuadra: cosechado, vendido, otras salidas y existencia, sin diferencia', async () => {
    const balance = await reporte('balance-de-produccion');

    expect(balance.filas).toEqual([
      expect.objectContaining({
        ciclo: 'LOT-CIC',
        cosechado: '50.0000',
        vendido: '20.0000',
        consumido: '0.0000',
        aProduccion: '0.0000',
        otrasSalidas: '5.0000',
        existencia: '25.0000',
        diferencia: '0.0000',
      }),
    ]);
  });

  it('las salidas sin documento traen el gasto del lote, no la venta', async () => {
    const salidas = await reporte('salidas-de-cosecha-sin-documento');

    expect(salidas.filas).toEqual([
      expect.objectContaining({ ciclo: 'LOT-CIC', clase: 'salida_por_consumo', motivo: 'gasto', cantidad: '5.0000' }),
    ]);
  });

  it('la venta de control del producto cosechado sigue sin regularizar', async () => {
    const salidas = await reporte('salidas-de-cosecha-sin-documento');

    const [fila] = salidas.secciones.find((s) => s.clave === 'ventas-de-control')!.filas;
    expect(fila).toMatchObject({ total: '50.00' });
  });

  it('la rentabilidad toma lo vendido del lote: ingreso de la línea, costo de lo que salió y existencia al precio de referencia', async () => {
    const rentabilidad = await reporte('rentabilidad');

    expect(rentabilidad.filas).toEqual([
      expect.objectContaining({
        ciclo: 'LOT-CIC',
        ingresos: '50.00',
        costoVendido: '8.00',
        margen: '42.00',
        existenciaEstimada: '62.50',
        deterioroOtros: '0.00',
      }),
    ]);
    expect(rentabilidad.totales).toMatchObject({ ingresos: '50.00', margen: '42.00' });
    expect(rentabilidad.notas.join(' ')).not.toContain('Solo incluye');
  });

  it('cultivos en proceso avisa del ciclo abierto con cosecha vendida, esté o no Contabilidad activa', async () => {
    const proceso = await reporte('cultivos-en-proceso');

    const abiertos = proceso.secciones.find((s) => s.clave === 'ciclos-abiertos-con-cosecha-vendida')!;
    expect(abiertos.filas).toEqual([
      expect.objectContaining({
        ciclo: 'LOT-CIC',
        parcelas: '2',
        ultimaCosecha: '2026-09-20',
        vendido: '20.0000',
        costoProvisional: '8.00',
        aviso: 'Ciclo abierto con cosecha vendida: la diferencia del cierre caerá en el ejercicio siguiente',
      }),
    ]);
  });

  it('sin ventas de sus lotes en el período el ciclo no sale en la sección', async () => {
    const respuesta = await propietario.get(
      '/api/cultivos/reportes/cultivos-en-proceso?desde=2026-01-01&hasta=2026-09-01',
    );

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(
      respuesta.cuerpo.secciones.find((s: { clave: string }) => s.clave === 'ciclos-abiertos-con-cosecha-vendida')
        .filas,
    ).toEqual([]);
  });
});
