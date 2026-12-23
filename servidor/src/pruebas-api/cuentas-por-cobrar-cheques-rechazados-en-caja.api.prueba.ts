/**
 * CXC-5: un cheque recibido en caja no tiene movimiento de Bancos. Al rechazarlo se dice dónde lo debitaron o que no
 * lo debitaron, y si cubría deuda fiscal y de control se rechazan sus dos recibos.
 */
import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearCuentaBancaria, saldoDe } from './soporte/escenarios-de-bancos.js';
import { registrarCliente } from './soporte/escenario-de-ventas.js';
import { P, prepararVentas, VENTAS, ventaDe, type EscenarioDeVentas } from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
let e: EscenarioDeVentas;
let clienteId: string;
let cuentaBancariaId: string;
let correlativo = 0;

beforeAll(async () => {
  e = await prepararVentas(entorno, 'Cheques en caja', ['terceros', 'cuentas-por-cobrar', 'bancos']);
  await comoPropietario('update cuentas_por_cobrar.funciones_de_empresa set cartera = true where empresa_id = $1', [
    e.cuenta.empresaId,
  ]);
  ({ clienteId } = await registrarCliente(e.cuenta, 'Ferretería El Clavo', { nit: '11111119' }));
  cuentaBancariaId = await crearCuentaBancaria(e.cuenta.propietario, 'Cuenta de cheques');
});

/** Un cargo sembrado: fiscal (saldo inicial) o de control (de una venta). */
async function sembrarCargo(total: string, ventaId: string | null): Promise<string> {
  correlativo += 1;
  const [fila] = await comoPropietario<{ id: string }>(
    `insert into cuentas_por_cobrar.documentos
       (empresa_id, cuenta_id, origen, clase, tipo, cliente_id, venta_id, numero, fecha_emision, vencimiento, total, saldo_al_inicio)
     values ($1, $9, $2, 'cargo', $3, $4, $5, $6, current_date - 10, current_date + 20, $7, $8) returning id`,
    [
      e.cuenta.empresaId,
      ventaId ? 'venta_de_control' : 'saldo_inicial',
      ventaId ? 'comprobante_interno' : 'factura',
      clienteId,
      ventaId,
      `R-${correlativo}`,
      total,
      ventaId ? null : total,
      e.cuenta.cuentaId,
    ],
  );
  return fila!.id;
}

async function pagarConCheque(cargos: Array<[string, string]>, monto: string) {
  const respuesta = await e.cuenta.propietario.post(`/api/${P}/pagos`, {
    turnoId: e.turnoId,
    clienteId,
    medioId: e.medios.cheque,
    monto,
    referencia: '8812',
    bancoDelCheque: 'Industrial',
    aplicaciones: cargos.map(([cargoId, abono]) => ({ cargoId, monto: abono })),
    claveDeIdempotencia: randomUUID(),
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return (respuesta.cuerpo.recibos as Array<{ cobroId: string }>).map(({ cobroId }) => cobroId);
}

const rechazar = (cobroId: string, cuerpo: Record<string, unknown>) =>
  e.cuenta.propietario.post(`/api/${P}/cobros/${cobroId}/rechazar`, { motivo: 'Sin fondos', ...cuerpo });

const saldos = async (ids: string[]) =>
  Promise.all(ids.map(async (id) => (await e.cuenta.propietario.get(`/api/${P}/documentos/${id}`)).cuerpo.saldo));

describe('rechazar un cheque recibido en caja', () => {
  it('pide decir dónde se debitó; con la cuenta registra un solo débito por los dos recibos', async () => {
    const venta = await e.vendedor.post(VENTAS, ventaDe(e, { clienteId }));
    const cargos = [await sembrarCargo('300.00', null), await sembrarCargo('50.00', venta.cuerpo.id as string)];
    const recibos = await pagarConCheque(
      [
        [cargos[0]!, '300.00'],
        [cargos[1]!, '50.00'],
      ],
      '350.00',
    );
    expect(recibos).toHaveLength(2);

    expect((await rechazar(recibos[0]!, {})).cuerpo.error.codigo).toBe('debito_del_rechazo_sin_indicar');
    const antes = Number(await saldoDe(e.cuenta.propietario, cuentaBancariaId));
    const respuesta = await rechazar(recibos[1]!, { cuentaBancariaId });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo.avisos[0]).toContain('cubría 2 recibos');
    expect(Number(await saldoDe(e.cuenta.propietario, cuentaBancariaId))).toBe(antes - 350);
    expect(await saldos(cargos)).toEqual(['300.00', '50.00']);
    const filas = await comoPropietario<{ estado: string; debito: string }>(
      `select estado, movimiento_de_rechazo_id as debito from cuentas_por_cobrar.cobros where id = any($1)`,
      [recibos],
    );
    expect(filas.map(({ estado }) => estado)).toEqual(['rechazado', 'rechazado']);
    expect(new Set(filas.map(({ debito }) => debito)).size).toBe(1);
  });

  it('si el banco no lo debitó, se rechaza sin movimiento y el cargo vuelve a deber', async () => {
    const cargo = await sembrarCargo('40.00', null);
    const [recibo] = await pagarConCheque([[cargo, '40.00']], '40.00');

    const respuesta = await rechazar(recibo!, { sinDebitoEnElBanco: true });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo).toMatchObject({ estado: 'rechazado', rechazo: { movimientoId: null } });
    expect(respuesta.cuerpo.avisos).toEqual(['No se registró ningún débito en Bancos.']);
    expect(await saldos([cargo])).toEqual(['40.00']);
  });
});
