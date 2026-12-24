import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  RUTA_DE_REPORTES,
  partidaManual,
  prepararEscenarioDeReportes,
  type EscenarioDeReportes,
} from './soporte/escenario-de-reportes.js';

const entorno = usarEntornoApi();
let escenario: EscenarioDeReportes;

const pedir = async (ruta: string, consulta: string) => {
  const respuesta = await escenario.cuenta.propietario.get(`${RUTA_DE_REPORTES}/${ruta}?${consulta}`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo;
};

interface FilaDelBalance {
  codigo: string;
  debe: string;
  haber: string;
  saldoInicial: { deudor: string; acreedor: string };
  saldoFinal: { deudor: string; acreedor: string };
}
const fila = (balance: { filas: FilaDelBalance[] }, codigo: string) => balance.filas.find((f) => f.codigo === codigo)!;

beforeAll(async () => {
  escenario = await prepararEscenarioDeReportes(entorno, 'reportesbalance');
});

describe('Balance de comprobación', () => {
  it('trae las cuentas de detalle y las de arriba con lo que suben, y cuadra', async () => {
    const balance = await pedir('balance-de-comprobacion', 'hasta=2026-01-31');

    expect(balance.filas.map((f: FilaDelBalance) => f.codigo)).toEqual(['1', '1.1', '1.2', '1.3', '2', '2.1']);
    expect(fila(balance, '1.1')).toMatchObject({
      debe: '100.00',
      haber: '1120.00',
      saldoFinal: { deudor: '0.00', acreedor: '1020.00' },
    });
    expect(fila(balance, '1')).toMatchObject({
      debe: '270.00',
      haber: '1170.00',
      saldoFinal: { deudor: '0.00', acreedor: '900.00' },
    });
    expect(fila(balance, '2.1').saldoFinal).toEqual({ deudor: '900.00', acreedor: '0.00' });
    expect(balance).toMatchObject({ cuadra: true, desde: '2026-01-01', hasta: '2026-01-31' });
    expect(balance.totales).toMatchObject({ debe: '1270.00', haber: '1270.00' });
  });

  it('con un nivel solo muestra hasta él', async () => {
    const balance = await pedir('balance-de-comprobacion', 'hasta=2026-01-31&nivel=1');

    expect(balance.filas.map((f: FilaDelBalance) => f.codigo)).toEqual(['1', '2']);
    expect(balance.totales.debe).toBe('1270.00');
  });

  it('desde un mes posterior, el saldo inicial arrastra lo anterior y sigue cuadrando', async () => {
    const balance = await pedir('balance-de-comprobacion', 'desde=2026-02-01&hasta=2026-02-28');

    expect(fila(balance, '1.1')).toMatchObject({
      saldoInicial: { deudor: '0.00', acreedor: '1020.00' },
      debe: '0.00',
      saldoFinal: { deudor: '0.00', acreedor: '1020.00' },
    });
    expect(fila(balance, '2.1').saldoInicial).toEqual({ deudor: '900.00', acreedor: '0.00' });
    expect(balance.cuadra).toBe(true);
  });

  it('el año siguiente, sin cierre anual, el resultado sin cerrar se arrastra y el balance cuadra', async () => {
    const balance = await pedir('balance-de-comprobacion', 'hasta=2027-01-31');

    expect(fila(balance, '2.1').saldoInicial).toEqual({ deudor: '900.00', acreedor: '0.00' });
    expect(balance.cuadra).toBe(true);
    expect(balance.totales.saldoInicial.deudor).not.toBe('0.00');
    expect(balance.totales.saldoInicial.deudor).toBe(balance.totales.saldoInicial.acreedor);
    expect(balance.totales.saldoFinal.deudor).not.toBe('0.00');
    expect(balance.totales.saldoFinal.deudor).toBe(balance.totales.saldoFinal.acreedor);
  });

  it('pide la fecha de corte', async () => {
    const respuesta = await escenario.cuenta.propietario.get(`${RUTA_DE_REPORTES}/balance-de-comprobacion`);

    expect(respuesta.estado).toBe(400);
  });
});

describe('Auxiliar por tercero', () => {
  const cuenta = () => `cuentaId=${escenario.cuentas.proveedores}`;

  it('trae por tercero sus movimientos con saldo corrido', async () => {
    const auxiliar = await pedir('auxiliar-por-tercero', `desde=2026-01-01&hasta=2026-01-31&${cuenta()}`);

    expect(auxiliar).toMatchObject({ cuentaCodigo: '1.1', saldoFinal: '-1020.00' });
    expect(auxiliar.terceros).toHaveLength(1);
    expect(auxiliar.terceros[0]).toMatchObject({
      terceroId: escenario.terceroId,
      nombre: 'Veterinaria El Quiroa',
      saldoAnterior: '0.00',
      debe: '100.00',
      haber: '1120.00',
      saldoFinal: '-1020.00',
    });
    expect(auxiliar.terceros[0].movimientos.map((m: { saldo: string }) => m.saldo)).toEqual(['100.00', '-1020.00']);
  });

  it('el saldo anterior cuenta lo que pasó antes del rango', async () => {
    const auxiliar = await pedir('auxiliar-por-tercero', `desde=2026-01-10&hasta=2026-01-31&${cuenta()}`);

    expect(auxiliar.terceros[0]).toMatchObject({ saldoAnterior: '100.00', saldoFinal: '-1020.00' });
    expect(auxiliar.terceros[0].movimientos).toHaveLength(1);
  });

  it('un tercero con saldo sin movimientos del rango sigue saliendo; otro tercero, no', async () => {
    const despues = await pedir('auxiliar-por-tercero', `desde=2026-02-01&hasta=2026-02-28&${cuenta()}`);
    expect(despues.terceros[0]).toMatchObject({ saldoAnterior: '-1020.00', movimientos: [] });

    const otro = await pedir(
      'auxiliar-por-tercero',
      `desde=2026-01-01&hasta=2026-01-31&${cuenta()}&terceroId=00000000-0000-4000-8000-000000000000`,
    );
    expect(otro.terceros).toEqual([]);
  });

  it('lo que no lleva tercero sale aparte y, con los terceros, suma el saldo del Mayor', async () => {
    const gasto = `cuentaId=${escenario.cuentas.gasto}`;

    const auxiliar = await pedir('auxiliar-por-tercero', `desde=2026-01-01&hasta=2026-01-31&${gasto}`);

    expect(auxiliar.terceros).toEqual([]);
    expect(auxiliar.sinTercero).toMatchObject({ saldoAnterior: '0.00', debe: '1000.00', haber: '100.00' });
    expect(auxiliar.sinTercero.movimientos).toHaveLength(2);
    expect(auxiliar).toMatchObject({ saldoDelMayor: '900.00', saldoFinal: '0.00', pideTercero: false });
  });

  it('lo sin tercero de antes del rango entra en su saldo anterior', async () => {
    const auxiliar = await pedir(
      'auxiliar-por-tercero',
      `desde=2026-02-01&hasta=2026-02-28&cuentaId=${escenario.cuentas.gasto}`,
    );

    expect(auxiliar.sinTercero).toMatchObject({ saldoAnterior: '900.00', saldoFinal: '900.00', movimientos: [] });
    expect(auxiliar.saldoDelMayor).toBe('900.00');
  });

  it('una cuenta con todo a nombre de alguien no trae renglón sin tercero', async () => {
    const auxiliar = await pedir('auxiliar-por-tercero', `desde=2026-01-01&hasta=2026-01-31&${cuenta()}`);

    expect(auxiliar).toMatchObject({ sinTercero: null, saldoDelMayor: '-1020.00' });
  });

  it('si lo sin tercero de antes del rango se anula entre sí, el renglón sale igual', async () => {
    const { cuentas } = escenario;
    await partidaManual(escenario, {
      tipo: 'diario',
      fecha: '2026-03-01',
      glosa: 'Se salda el gasto',
      referenciaDeRespaldo: 'Hoja de trabajo del contador',
      lineas: [
        { cuentaId: cuentas.iva, debe: '900.00', haber: '0' },
        { cuentaId: cuentas.gasto, debe: '0', haber: '900.00' },
      ],
    });

    const auxiliar = await pedir('auxiliar-por-tercero', `desde=2026-06-01&hasta=2026-06-30&cuentaId=${cuentas.gasto}`);

    expect(auxiliar.sinTercero).toMatchObject({ saldoAnterior: '0.00', saldoFinal: '0.00', movimientos: [] });
  });
});
