import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { cerrarMes, reabrirMes } from './soporte/escenario-de-cierre-mensual.js';
import {
  RUTA_DE_REPORTES,
  partidaManual,
  prepararEscenarioDeReportes,
  type EscenarioDeReportes,
} from './soporte/escenario-de-reportes.js';

const entorno = usarEntornoApi();
const ENERO = 'desde=2026-01-01&hasta=2026-01-31';
let escenario: EscenarioDeReportes;

const propietario = () => escenario.cuenta.propietario;
const pedir = async (ruta: string, consulta: string) => {
  const respuesta = await propietario().get(`${RUTA_DE_REPORTES}/${ruta}?${consulta}`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo;
};
interface MovimientoDeLibro {
  debe: string;
  haber: string;
  saldo: string;
}

beforeAll(async () => {
  escenario = await prepararEscenarioDeReportes(entorno, 'reporteslibros');
});

describe('Diario', () => {
  it('ordena con la apertura primero aunque tenga el número más alto, y suma lo contabilizado', async () => {
    const diario = await pedir('diario', ENERO);

    expect(diario.partidas.map((p: { numero: number }) => p.numero)).toEqual([3, 2, 1]);
    expect(diario.partidas[0]).toMatchObject({ tipo: 'apertura', fecha: '2026-01-01', anulada: false });
    expect(diario.partidas[0].lineas).toHaveLength(2);
    expect(diario.partidas.map((p: { numeroDeDiario: number | null }) => p.numeroDeDiario)).toEqual([null, null, null]);
    expect(diario).toMatchObject({ total: 3, debe: '1270.00', haber: '1270.00' });
  });

  it('filtra por tipo y por rango, y pagina', async () => {
    expect((await pedir('diario', `${ENERO}&tipo=apertura`)).total).toBe(1);
    expect((await pedir('diario', 'desde=2026-01-10&hasta=2026-01-31')).total).toBe(1);
    const pagina = await pedir('diario', `${ENERO}&limite=2&pagina=2`);
    expect(pagina.partidas.map((p: { numero: number }) => p.numero)).toEqual([1]);
    expect(pagina.total).toBe(3);
  });

  it('un rango al revés da error', async () => {
    const respuesta = await propietario().get(`${RUTA_DE_REPORTES}/diario?desde=2026-02-01&hasta=2026-01-01`);

    expect(respuesta.estado).toBe(400);
    expect(respuesta.cuerpo.error.codigo).toBe('rango_de_fechas_invalido');
  });

  it('al cerrar el mes muestra el número de Diario en orden de fecha y lo pierde al reabrirlo (P-3 b)', async () => {
    const cerrado = await cerrarMes(propietario(), 1, { motivo: 'Diferencia de proveedores por regularizar' });
    expect(cerrado.estado, JSON.stringify(cerrado.cuerpo)).toBe(200);

    const diario = await pedir('diario', ENERO);

    expect(
      diario.partidas.map((p: { numero: number; numeroDeDiario: number }) => [p.numero, p.numeroDeDiario]),
    ).toEqual([
      [3, 1],
      [2, 2],
      [1, 3],
    ]);
    expect((await reabrirMes(propietario(), 1)).estado).toBe(200);
    const reabierto = await pedir('diario', ENERO);
    expect(reabierto.partidas.map((p: { numeroDeDiario: number | null }) => p.numeroDeDiario)).toEqual([
      null,
      null,
      null,
    ]);
  });

  it('una partida anulada se queda marcada y no suma', async () => {
    const id = await partidaManual(escenario, {
      tipo: 'ajuste',
      fecha: '2026-01-20',
      glosa: 'Se anulará',
      lineas: [
        { cuentaId: escenario.cuentas.iva, debe: '30.00', haber: '0' },
        { cuentaId: escenario.cuentas.retenciones, debe: '0', haber: '30.00' },
      ],
    });
    const anulada = await propietario().post(`/api/contabilidad/partidas/${id}/anular`, {
      motivo: 'Error de digitación',
    });
    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);

    const diario = await pedir('diario', ENERO);

    expect(diario.total).toBe(4);
    expect(diario.partidas.find((p: { id: string }) => p.id === id)).toMatchObject({ anulada: true });
    expect(diario.debe).toBe('1270.00');
  });
});

describe('Mayor', () => {
  it('trae el saldo corrido de la cuenta con sus movimientos en orden', async () => {
    const mayor = await pedir('mayor', `${ENERO}&cuentaId=${escenario.cuentas.proveedores}`);

    expect(mayor.total).toBe(1);
    const proveedores = mayor.cuentas[0];
    expect(proveedores).toMatchObject({ codigo: '1.1', saldoAnterior: '0.00', saldoFinal: '-1020.00' });
    expect(proveedores.movimientos.map((m: MovimientoDeLibro) => [m.debe, m.haber, m.saldo])).toEqual([
      ['100.00', '0.00', '100.00'],
      ['0.00', '1120.00', '-1020.00'],
    ]);
  });

  it('un rango de códigos trae las cuentas de detalle que caen en él', async () => {
    const mayor = await pedir('mayor', `${ENERO}&codigoDesde=1.1&codigoHasta=1.2`);

    expect(mayor.cuentas.map((c: { codigo: string }) => c.codigo)).toEqual(['1.1', '1.2']);
  });

  it('el mes siguiente arrastra el saldo anterior de las cuentas de balance aunque no se muevan', async () => {
    const mayor = await pedir('mayor', `desde=2026-02-01&hasta=2026-02-28&codigoDesde=1.1&codigoHasta=1.1`);

    expect(mayor.cuentas[0]).toMatchObject({ saldoAnterior: '-1020.00', movimientos: [], saldoFinal: '-1020.00' });
  });

  it('el año siguiente, sin cierre anual, las cuentas de resultados siguen arrastrando su saldo', async () => {
    const mayor = await pedir('mayor', 'desde=2027-01-01&hasta=2027-12-31');

    const porCodigo = Object.fromEntries(mayor.cuentas.map((c: { codigo: string }) => [c.codigo, c]));
    expect(Object.keys(porCodigo).sort()).toEqual(['1.1', '1.2', '1.3', '2.1']);
    expect(porCodigo['2.1']).toMatchObject({ saldoAnterior: '900.00', saldoFinal: '900.00' });
    expect(porCodigo['1.2']).toMatchObject({ saldoAnterior: '170.00', saldoFinal: '170.00' });
    expect(porCodigo['1.3']).toMatchObject({ saldoAnterior: '-50.00' });
  });

  it('una cuenta que no existe da error', async () => {
    const respuesta = await propietario().get(
      `${RUTA_DE_REPORTES}/mayor?${ENERO}&cuentaId=00000000-0000-4000-8000-000000000000`,
    );

    expect(respuesta.estado).toBe(404);
    expect(respuesta.cuerpo.error.codigo).toBe('no_encontrado');
  });
});
