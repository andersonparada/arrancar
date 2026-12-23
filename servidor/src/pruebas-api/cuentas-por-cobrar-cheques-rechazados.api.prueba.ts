/**
 * CXC-5: el rechazo de un cheque depositado o ligado (§8.5 de cartera): el débito en Bancos, la factura que vuelve a
 * deber, la retención que se queda, el recibo que no se reescribe y el débito que Bancos ya no deja cambiar.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { EscenarioDeCobrosApi, RUTA_DE_CARTERA as RUTA } from './soporte/escenario-de-cobros.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { saldoDe } from './soporte/escenarios-de-bancos.js';
import { fijarTopeDeCobroDirecto } from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
let e: EscenarioDeCobrosApi;

beforeAll(async () => {
  e = await EscenarioDeCobrosApi.preparar(entorno, 'chequesrechazados');
  await fijarTopeDeCobroDirecto(entorno, e.escenario.cuenta.empresaId, 1000);
});

const rechazar = (cobroId: string, cuerpo: Record<string, unknown> = {}) =>
  e.propietario.post(`${RUTA}/cobros/${cobroId}/rechazar`, { motivo: 'Sin fondos', ...cuerpo });

async function cobrar(cuerpo: Record<string, unknown>) {
  const cobro = await e.cobrar(cuerpo);
  expect(cobro.estado, JSON.stringify(cobro.cuerpo)).toBe(201);
  return cobro.cuerpo;
}

const conDeposito = (aplicaciones: unknown[], monto: string, cambios: Record<string, unknown> = {}) => ({
  forma: 'deposito',
  medio: 'cheque',
  monto,
  referencia: 'Cheque 5521',
  cuentaBancariaId: e.cuentaBancariaId,
  aplicaciones,
  ...cambios,
});

describe('rechazar un cheque depositado', () => {
  it('debita el banco, la factura vuelve a deber el neto de la retención y el recibo queda como salió', async () => {
    const factura = await e.facturar('11200.00');
    const retenido = factura.retencion!.monto;
    const neto = (11200 - Number(retenido)).toFixed(2);
    const cobro = await cobrar(
      conDeposito([{ cargoId: factura.id, monto: neto }], neto, {
        retenciones: [{ retencionId: factura.retencion!.id }],
      }),
    );
    const reciboAntes = (await e.propietario.get(`${RUTA}/cobros/${cobro.id}/recibo`)).cuerpo;
    const saldoConElCheque = Number(await saldoDe(e.propietario, e.cuentaBancariaId));

    const respuesta = await rechazar(cobro.id);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo).toMatchObject({ estado: 'rechazado', aplicado: '0.00', retenido: retenido });
    expect(respuesta.cuerpo.avisos).toEqual([
      'Las retenciones se mantienen: el cliente debe solo el neto. Si no le va a retener, quítelas en la ficha de este recibo.',
    ]);
    expect((await e.documento(factura.id)).saldo).toBe(neto);
    expect(Number(await saldoDe(e.propietario, e.cuentaBancariaId))).toBe(saldoConElCheque - Number(neto));

    const recibo = (await e.propietario.get(`${RUTA}/cobros/${cobro.id}/recibo`)).cuerpo;
    const { fecha, motivo } = respuesta.cuerpo.rechazo;
    expect(recibo).toEqual({ ...reciboAntes, estado: 'rechazado', rechazo: { fecha, motivo } });

    const debito = respuesta.cuerpo.rechazo.movimientoId as string;
    const [concepto] = await comoPropietario<{ clave: string }>(
      `select c.clave_de_sistema as clave from bancos.movimientos m join bancos.conceptos c on c.id = m.concepto_id
       where m.id = $1`,
      [debito],
    );
    expect(concepto?.clave).toBe('cheque_rechazado');
    const anular = await e.propietario.post(`/api/bancos/notas/${debito}/anular`, { motivo: 'Por error' });
    expect(anular.cuerpo.error.codigo).toBe('movimiento_de_un_cobro');
    const [auditoria] = await comoPropietario<{ causa: string }>(
      `select anterior->>'causa' as causa from core.auditoria where recurso = 'cuentas-por-cobrar.cobros'
       and registro_id = $1 and accion = 'anular'`,
      [cobro.id],
    );
    expect(auditoria?.causa).toBe('rechazo');
  });

  it('una nota ligada se debita en su cuenta y no se puede rechazar dos veces', async () => {
    const movimientoId = await e.notaMarcada('300.00');
    const factura = await e.facturar('300.00');
    const cobro = await cobrar({
      forma: 'nota_ligada',
      medio: 'cheque',
      movimientoId,
      aplicaciones: [{ cargoId: factura.id, monto: '300.00' }],
    });

    const [uno, dos] = await Promise.all([rechazar(cobro.id), rechazar(cobro.id)]);

    expect([uno.estado, dos.estado].sort()).toEqual([200, 422]);
    expect((await e.documento(factura.id)).saldo).toBe('300.00');
    const nota = (await e.propietario.get(`/api/bancos/notas/${movimientoId}`)).cuerpo;
    expect(nota.ligas).toEqual([expect.objectContaining({ modulo: 'cuentas-por-cobrar', situacion: 'rechazada' })]);
  });

  it('rechaza lo que no es cheque, la fecha anterior al cobro, la cuenta de más y la falta de permiso', async () => {
    const transferencia = await cobrar({
      ...conDeposito([], '10.00'),
      medio: 'transferencia',
      anticipo: deBien(),
      claseDelSaldoAFavor: 'cobro',
    });
    const cheque = await cobrar(conDeposito([], '10.00', { anticipo: deBien(), claseDelSaldoAFavor: 'cobro' }));
    const lector = await crearUsuarioConPermisos(entorno, e.escenario.cuenta, {
      nombres: 'Lector',
      apellidos: 'Cheques',
      permisos: ['cuentas-por-cobrar.cobros.ver'],
    });

    expect((await rechazar(transferencia.id)).cuerpo.error.codigo).toBe('cobro_no_es_cheque');
    expect((await rechazar(cheque.id, { fecha: '2000-01-01' })).cuerpo.error.codigo).toBe('fecha_de_rechazo_invalida');
    const conCuenta = await rechazar(cheque.id, { cuentaBancariaId: e.cuentaBancariaId });
    expect(conCuenta.cuerpo.error.codigo).toBe('debito_del_rechazo_ya_definido');
    const sinPermiso = await lector.post(`${RUTA}/cobros/${cheque.id}/rechazar`, { motivo: 'x' });
    expect(sinPermiso.estado).toBe(403);
    expect((await rechazar(cheque.id, { motivo: '  ' })).estado).toBe(400);
  });
});

async function crearChequera(): Promise<string> {
  const ruta = `/api/bancos/cuentas-bancarias/${e.cuentaBancariaId}/chequeras`;
  const creada = await e.propietario.post(ruta, { serie: null, desde: 1, hasta: 20 });
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  await e.propietario.patch(`/api/bancos/chequeras/${creada.cuerpo.id}/formato`, {
    formatoDeChequeId: null,
    plantillaDeCheque: 'cheque_suelto',
  });
  return creada.cuerpo.id as string;
}

describe('rechazar un cheque del que ya se devolvió lo que sobró', () => {
  it('no lo registra, no debita el banco y el cobro sigue vigente', async () => {
    const factura = await e.facturar('100.00');
    const cobro = await cobrar(
      conDeposito([{ cargoId: factura.id, monto: '100.00' }], '150.00', { claseDelSaldoAFavor: 'cobro' }),
    );
    const devolucion = await e.propietario.post(`${RUTA}/devoluciones`, {
      clienteId: e.clienteId,
      motivo: 'Pagó de más',
      medio: 'cheque',
      chequeraId: await crearChequera(),
      recibidoPor: 'Juan Quiroa',
      origenes: [{ cobroId: cobro.id, monto: '50.00' }],
    });
    expect(devolucion.estado, JSON.stringify(devolucion.cuerpo)).toBe(201);
    const saldoAntes = await saldoDe(e.propietario, e.cuentaBancariaId);

    const respuesta = await rechazar(cobro.id);

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error).toMatchObject({
      codigo: 'cobro_con_devoluciones',
      mensaje:
        'De este cobro ya se devolvió dinero al cliente. Anule la devolución solo si el dinero no salió. Si ya salió, este caso todavía no se puede registrar.',
    });
    expect(await saldoDe(e.propietario, e.cuentaBancariaId)).toBe(saldoAntes);
    expect((await e.propietario.get(`${RUTA}/cobros/${cobro.id}`)).cuerpo).toMatchObject({ estado: 'vigente' });
    expect((await e.documento(factura.id)).saldo).toBe('0.00');
  });
});

/** Con Bancos activo no se cobra un cheque sin caja: se cobra antes de activarlo. */
async function cobrarAntesDeTenerBancos(cuerpo: Record<string, unknown>) {
  const { cuentaId } = e.escenario.cuenta;
  await comoPropietario(`delete from core.cuenta_modulos where cuenta_id = $1 and modulo_clave = 'bancos'`, [cuentaId]);
  try {
    return await cobrar(cuerpo);
  } finally {
    await comoPropietario(`insert into core.cuenta_modulos (cuenta_id, modulo_clave) values ($1, 'bancos')`, [
      cuentaId,
    ]);
  }
}

describe('rechazar un cheque cobrado sin caja ni banco, con Bancos ya activo', () => {
  it('lo debita una sola vez en la cuenta elegida', async () => {
    const cobro = await cobrarAntesDeTenerBancos({
      forma: 'directo',
      medio: 'cheque',
      monto: '90.00',
      referencia: '661',
      bancoDelCheque: 'Banrural',
      anticipo: deBien(),
      claseDelSaldoAFavor: 'cobro',
    });
    const antes = Number(await saldoDe(e.propietario, e.cuentaBancariaId));
    const cuerpo = { cuentaBancariaId: e.cuentaBancariaId };

    const respuesta = await rechazar(cobro.id, cuerpo);
    const repetido = await rechazar(cobro.id, cuerpo);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(repetido.cuerpo.error.codigo).toBe('cobro_no_vigente');
    expect(Number(await saldoDe(e.propietario, e.cuentaBancariaId))).toBe(antes - 90);
  });
});

function deBien() {
  return { naturaleza: 'bien' };
}
