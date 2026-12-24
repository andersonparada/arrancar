/**
 * CXC-3b-R: la cuenta de apertura sobre un saldo reabierto. No entra dinero, así que ningún corte puede mostrar un saldo
 * a favor: con la carga abierta el registro entero lleva el día en que cabe; cerrada, se rechaza la fecha anterior.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { EscenarioDeCobrosApi, RUTA_DE_CARTERA as RUTA } from './soporte/escenario-de-cobros.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import {
  cargaDe,
  cargarSaldo,
  fijarElInicio,
  INICIO,
  solicitudDeSaldo,
} from './soporte/escenario-de-saldos-de-clientes.js';
import { registrarCliente } from './soporte/escenario-de-ventas.js';

const entorno = usarEntornoApi();
const COBRADO_EL = '2026-02-05';
const ANULADO_EL = '2026-02-10';
let e: EscenarioDeCobrosApi;
const reabiertos = {} as Record<'abierta' | 'cerrada', { clienteId: string; cargoId: string }>;

const ok = <T extends { estado: number; cuerpo: any }>(respuesta: T, estado = 200) => {
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(estado);
  return respuesta.cuerpo;
};

async function cobrar(clienteId: string, cargoId: string, monto: string) {
  const cobro = await e.cobrar({
    ...{ clienteId, fecha: COBRADO_EL, monto, forma: 'deposito', medio: 'transferencia' },
    ...{ cuentaBancariaId: e.cuentaBancariaId, aplicaciones: [{ cargoId, monto }] },
  });
  return ok(cobro, 201).id as string;
}

/**
 * Un saldo inicial de Q1,000 cobrado entero el 5 de febrero; el cobro grande se anula el 10. El abono de Q100 sigue en
 * pie porque con la carga abierta la apertura solo aplica a un cargo con movimientos.
 */
async function saldoReabierto(nombre: string, numero: string) {
  const { clienteId } = await registrarCliente(e.escenario.cuenta, nombre);
  const solicitud = solicitudDeSaldo(clienteId, { numero, total: '1000.00', saldoPendiente: '1000.00' });
  const cargoId = await cargarSaldo(e.propietario, solicitud);
  await cobrar(clienteId, cargoId, '100.00');
  const anulado = await cobrar(clienteId, cargoId, '900.00');
  ok(await e.propietario.post(`${RUTA}/cobros/${anulado}/anular`, { motivo: 'Mal registrado' }));
  await comoPropietario('update cuentas_por_cobrar.cobros set fecha_de_anulacion = $2 where id = $1', [
    anulado,
    ANULADO_EL,
  ]);
  return { clienteId, cargoId };
}

const apertura = ({ clienteId, cargoId }: { clienteId: string; cargoId: string }, fecha?: string) =>
  e.propietario.post(`${RUTA}/cobros/apertura`, {
    ...{ clienteId, motivo: 'Cobrado antes del corte', fecha },
    aplicaciones: [{ cargoId, monto: '900.00' }],
  });

async function alCorte(clienteId: string, corte: string) {
  const saldos = ok(await e.propietario.get(`${RUTA}/clientes/${clienteId}/saldos?corte=${corte}`));
  const reporte = `${RUTA}/reportes/saldos-a-favor?corte=${corte}&clienteId=${clienteId}`;
  return { porCobrar: saldos.deuda as string, aFavor: ok(await e.propietario.get(reporte)).totales.total as string };
}

beforeAll(async () => {
  e = await EscenarioDeCobrosApi.preparar(entorno, 'reabiertoapertura');
  await fijarElInicio(e.escenario.cuenta);
  reabiertos.abierta = await saldoReabierto('Finca El Amate', 'R-1');
  reabiertos.cerrada = await saldoReabierto('Comercial Ixcot', 'R-2');
});

describe('cuenta de apertura sobre un saldo reabierto', () => {
  it('con la carga abierta, el registro entero lleva el día en que cabe y nunca hay saldo a favor', async () => {
    const registro = ok(await apertura(reabiertos.abierta), 201);
    expect(registro.fecha).toBe(ANULADO_EL);
    const cortes = [];
    for (const corte of ['2026-01-31', '2026-02-07', ANULADO_EL]) {
      cortes.push(await alCorte(reabiertos.abierta.clienteId, corte));
    }
    expect(cortes).toEqual([
      { porCobrar: '1000.00', aFavor: '0.00' },
      { porCobrar: '0.00', aFavor: '0.00' },
      { porCobrar: '0.00', aFavor: '0.00' },
    ]);
  });

  it('con la carga cerrada, rechaza la fecha anterior al día en que se reabrió', async () => {
    ok(await e.propietario.post(`${cargaDe(e.escenario.cuenta)}/cerrar`, { motivo: 'Listo' }));
    const antes = await apertura(reabiertos.cerrada, INICIO);
    expect(antes.cuerpo.error.codigo).toBe('fecha_de_aplicacion_invalida');
    expect(antes.cuerpo.error.mensaje).toContain('se reabrió el');
    expect(ok(await apertura(reabiertos.cerrada), 201).fecha).toBe(HOY);
    expect((await alCorte(reabiertos.cerrada.clienteId, '2026-01-31')).aFavor).toBe('0.00');
  });
});
