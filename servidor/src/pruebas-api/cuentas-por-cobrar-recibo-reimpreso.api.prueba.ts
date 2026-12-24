/**
 * El recibo se reimprime como se entregó (§24.8-I y CXC-3b, respuesta del representante, punto 1): aplicar, quitar,
 * devolver o anular después no le cambia documentos, montos ni saldos; solo su estado. El cruce, en `-cruce-de-saldos`.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { EscenarioDeCobrosApi, RUTA_DE_CARTERA as RUTA } from './soporte/escenario-de-cobros.js';

const entorno = usarEntornoApi();
let e: EscenarioDeCobrosApi;

beforeAll(async () => {
  e = await EscenarioDeCobrosApi.preparar(entorno, 'cobroscxcrecibos');
});

async function hacer(ruta: string, cuerpo: Record<string, unknown>) {
  const respuesta = await e.propietario.post(`${RUTA}/${ruta}`, cuerpo);
  expect(respuesta.estado, `${ruta}: ${JSON.stringify(respuesta.cuerpo)}`).toBeLessThan(300);
  return respuesta.cuerpo;
}

const depositar = (monto: string, resto: Record<string, unknown>) =>
  hacer('cobros', {
    clienteId: e.clienteId,
    forma: 'deposito',
    medio: 'transferencia',
    monto,
    cuentaBancariaId: e.cuentaBancariaId,
    ...resto,
  });

const aplicar = (cobroId: string, cargoId: string, monto: string) =>
  hacer(`cobros/${cobroId}/aplicar`, { aplicaciones: [{ cargoId, monto }] });

async function quitar(cobroId: string, cargoId: string) {
  const [aplicacion] = await comoPropietario<{ id: string }>(
    'select id from cuentas_por_cobrar.aplicaciones_de_cobros where cobro_id = $1 and cargo_id = $2 and vigente',
    [cobroId, cargoId],
  );
  await hacer(`aplicaciones-de-cobros/${aplicacion!.id}/quitar`, { motivo: 'Era de otra factura' });
}

async function reciboDe(cobroId: string) {
  const respuesta = await e.propietario.get(`${RUTA}/cobros/${cobroId}/recibo`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo;
}

const suma = (lineas: { monto: string }[]) => lineas.reduce((total, { monto }) => total + Number(monto), 0);

describe('el recibo que se reimprime', () => {
  it('no cambia al aplicar lo que sobró, al devolver una parte ni al quitar lo que pagó', async () => {
    const pagada = await e.facturar('600.00');
    const otra = await e.facturar('500.00');
    const { id } = await depositar('1000.00', { aplicaciones: [{ cargoId: pagada.id, monto: '600.00' }] });
    const entregado = await reciboDe(id);
    expect(entregado).toMatchObject({
      aplicaciones: [{ cargoId: pagada.id, monto: '600.00', vigente: true }],
      saldoAFavor: '400.00',
      saldoAnterior: '1100.00',
      saldoNuevo: '500.00',
      esAnticipo: false,
    });

    await aplicar(id, otra.id, '150.00');
    expect(await reciboDe(id), 'después de aplicar').toEqual(entregado);
    await hacer('devoluciones', {
      clienteId: e.clienteId,
      motivo: 'Pagó de más',
      medio: 'nota_de_debito',
      cuentaBancariaId: e.cuentaBancariaId,
      recibidoPor: 'Distribuidora Quiroa',
      origenes: [{ cobroId: id, monto: '100.00' }],
    });
    expect(await reciboDe(id), 'después de devolver').toEqual(entregado);
    await quitar(id, pagada.id);
    expect(await reciboDe(id), 'después de quitar').toEqual(entregado);
  });

  it('un anticipo sigue diciendo «Anticipo» cuando después paga una factura que no existía', async () => {
    const { id } = await depositar('300.00', { anticipo: { naturaleza: 'bien' }, claseDelSaldoAFavor: 'cobro' });
    const entregado = await reciboDe(id);
    expect(entregado).toMatchObject({ aplicaciones: [], saldoAFavor: '300.00', esAnticipo: true });

    const factura = await e.facturar('300.00');
    await aplicar(id, factura.id, '300.00');
    expect(await reciboDe(id)).toEqual(entregado);
  });

  it('lo pagado, lo retenido y lo perdonado explican la baja del saldo; al anularlo solo cambia su estado', async () => {
    const { id: cargoId, retencion } = await e.facturar('11200.00');
    const pagado = (11_200 - Number(retencion!.monto) - 0.5).toFixed(2);
    const { id } = await depositar(pagado, {
      aplicaciones: [{ cargoId, monto: pagado }],
      retenciones: [{ retencionId: retencion!.id }],
      diferenciasMenores: [{ cargoId, monto: '0.50' }],
    });
    const entregado = await reciboDe(id);
    expect(entregado.diferencias).toEqual([expect.objectContaining({ cargoId, monto: '0.50', vigente: true })]);
    const bajado = suma([...entregado.aplicaciones, ...entregado.retenciones, ...entregado.diferencias]);
    expect(bajado).toBeCloseTo(11_200, 2);
    expect(Number(entregado.saldoAnterior) - Number(entregado.saldoNuevo)).toBeCloseTo(bajado, 2);

    await hacer(`cobros/${id}/anular`, { motivo: 'Mal digitado' });
    expect(await reciboDe(id)).toEqual({ ...entregado, estado: 'anulado' });
  });
});

describe('los nombres del recibo', () => {
  it('son los del día en que se entregó, aunque el cliente y quien cobró cambien de nombre', async () => {
    const cargo = await e.facturar('100.00');
    const { id } = await depositar('100.00', { aplicaciones: [{ cargoId: cargo.id, monto: '100.00' }] });
    const entregado = await reciboDe(id);
    expect(entregado.clienteNombre).toBeTruthy();
    expect(entregado.recibidoPor).toBeTruthy();
    await comoPropietario(
      `update terceros.terceros set nombre_mostrar = 'Otro nombre'
       where id = (select tercero_id from terceros.clientes where id = $1)`,
      [e.clienteId],
    );
    await comoPropietario(
      `update core.usuarios set nombres = 'Persona', apellidos = 'Cambiada'
       where id = (select creado_por from cuentas_por_cobrar.cobros where id = $1)`,
      [id],
    );
    expect(await reciboDe(id)).toMatchObject({
      clienteNombre: entregado.clienteNombre,
      recibidoPor: entregado.recibidoPor,
    });
  });
});
