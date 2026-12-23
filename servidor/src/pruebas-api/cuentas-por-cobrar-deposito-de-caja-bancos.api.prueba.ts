/**
 * VCJ-10: con Bancos activo, el depósito de un turno se confirma registrando la nota de crédito en la cuenta que lo
 * recibió o ligando una nota que ya existe. Una segunda persona lo confirma, la nota no se toca desde Bancos y una
 * misma nota no sirve para dos depósitos.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { esperarLigaDeOrigen } from './soporte/ligas-de-bancos.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { armarEscenarioDeCaja, cajaConTurno, MOVIMIENTOS, type EscenarioDeCaja } from './soporte/escenario-de-caja.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { conceptoGeneral, crearCuentaBancaria, saldoDe } from './soporte/escenarios-de-bancos.js';
import { crearImagenPng } from './soporte/imagenes.js';

const entorno = usarEntornoApi();
const DEPOSITO_DE_CAJA = { modulo: 'cuentas-por-cobrar', caso: 'deposito_de_caja' };
let e: EscenarioDeCaja;
let cuentaBancariaId: string;
let turnoId: string;

beforeAll(async () => {
  e = await armarEscenarioDeCaja(entorno, 'Depósito de caja con bancos', 'depcajabancos');
  await entorno.soporte.put(`/api/plataforma/cuentas/${e.cuenta.cuentaId}/modulos/bancos`);
  cuentaBancariaId = await crearCuentaBancaria(e.cuenta.propietario, 'Cuenta del turno');
  turnoId = (await cajaConTurno(e.ana, 'Caja del depósito', '500.00')).turnoId;
});

async function depositar(monto: string): Promise<string> {
  const boleta = (await e.ana.subirImagen('POST', `${MOVIMIENTOS}/comprobantes`, await crearImagenPng(80, 60))).cuerpo
    .archivoId;
  const datos = { turnoId, tipo: 'deposito', medioId: e.efectivo, monto, descripcion: 'Al banco' };
  const respuesta = await e.ana.post(MOVIMIENTOS, { ...datos, fotoArchivoId: boleta });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.id as string;
}

const confirmar = (id: string, cuerpo: Record<string, unknown>) =>
  e.encargado.post(`${MOVIMIENTOS}/${id}/confirmar`, cuerpo);

async function notaDeCredito(monto: string): Promise<string> {
  const creada = await e.cuenta.propietario.post('/api/bancos/notas', {
    cuentaBancariaId,
    tipo: 'credito',
    fecha: HOY,
    monto,
    referencia: 'Boleta 991',
    beneficiario: 'Depósito del turno',
    observaciones: null,
    conceptoId: await conceptoGeneral(e.cuenta.propietario),
  });
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  return creada.cuerpo.id as string;
}

describe('confirmar el depósito registrando la nota de Bancos', () => {
  it('crea la nota de crédito con su origen, suma al saldo y deja el depósito ligado', async () => {
    const deposito = await depositar('40.00');
    const saldoAntes = await saldoDe(e.cuenta.propietario, cuentaBancariaId);

    const respuesta = await confirmar(deposito, { cuentaBancariaId, referencia: 'Boleta 5521' });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo).toMatchObject({ confirmacion: 'confirmado', movimientoDeBancoId: expect.any(String) });
    expect(Number(await saldoDe(e.cuenta.propietario, cuentaBancariaId)) - Number(saldoAntes)).toBeCloseTo(40, 2);
    const [nota] = await comoPropietario<{ modulo: string; documento: string; referencia: string }>(
      `select modulo_de_origen as modulo, documento_de_origen_id as documento, referencia
         from bancos.movimientos where id = $1`,
      [respuesta.cuerpo.movimientoDeBancoId],
    );
    expect(nota).toEqual({ modulo: 'cuentas-por-cobrar', documento: deposito, referencia: 'Boleta 5521' });
  });

  it('la nota que confirmó el depósito no se anula ni se elimina desde Bancos', async () => {
    const deposito = await depositar('12.00');
    const { movimientoDeBancoId } = (await confirmar(deposito, { cuentaBancariaId })).cuerpo;

    const anulada = await e.cuenta.propietario.post(`/api/bancos/notas/${movimientoDeBancoId}/anular`, {
      motivo: 'Por error',
    });
    const eliminada = await e.cuenta.propietario.delete(`/api/bancos/notas/${movimientoDeBancoId}`, {
      motivo: 'Por error',
    });

    expect(anulada.cuerpo.error.codigo).toBe('movimiento_de_un_deposito_de_caja');
    expect(eliminada.cuerpo.error.codigo).toBe('movimiento_de_un_deposito_de_caja');
    await esperarLigaDeOrigen(e.cuenta.propietario, movimientoDeBancoId, DEPOSITO_DE_CAJA);
  });

  it('quien lo registró no lo confirma solo si hay otra persona que pueda', async () => {
    const deposito = await depositar('8.00');
    const propia = await e.ana.post(`${MOVIMIENTOS}/${deposito}/confirmar`, { cuentaBancariaId });

    expect(propia.estado).toBe(403);
  });
});

describe('confirmar el depósito con una nota que ya existe', () => {
  it('liga la nota de crédito del mismo monto y no crea otra', async () => {
    const deposito = await depositar('25.50');
    const nota = await notaDeCredito('25.50');
    const saldoAntes = await saldoDe(e.cuenta.propietario, cuentaBancariaId);

    const respuesta = await confirmar(deposito, { movimientoDeBancoId: nota });

    expect(respuesta.cuerpo).toMatchObject({ confirmacion: 'confirmado', movimientoDeBancoId: nota });
    expect(await saldoDe(e.cuenta.propietario, cuentaBancariaId)).toBe(saldoAntes);
  });

  it('la nota ligada toma el origen del depósito y ya no se anula, corrige ni elimina desde Bancos', async () => {
    const deposito = await depositar('13.00');
    const nota = await notaDeCredito('13.00');
    await confirmar(deposito, { movimientoDeBancoId: nota });

    const [fila] = await comoPropietario<{ modulo: string; documento: string }>(
      'select modulo_de_origen as modulo, documento_de_origen_id as documento from bancos.movimientos where id = $1',
      [nota],
    );
    const anulada = await e.cuenta.propietario.post(`/api/bancos/notas/${nota}/anular`, { motivo: 'Por error' });
    const eliminada = await e.cuenta.propietario.delete(`/api/bancos/notas/${nota}`, { motivo: 'Por error' });
    const corregida = await e.cuenta.propietario.put(`/api/bancos/notas/${nota}`, {
      cuentaBancariaId,
      tipo: 'credito',
      fecha: HOY,
      monto: '14.00',
      referencia: null,
      beneficiario: 'Otro',
      observaciones: null,
      conceptoId: await conceptoGeneral(e.cuenta.propietario),
    });

    expect(fila).toEqual({ modulo: 'cuentas-por-cobrar', documento: deposito });
    expect(anulada.cuerpo.error.codigo).toBe('movimiento_de_un_deposito_de_caja');
    expect(eliminada.cuerpo.error.codigo).toBe('movimiento_de_un_deposito_de_caja');
    expect(corregida.cuerpo.error.codigo).toBe('movimiento_de_un_deposito_de_caja');
    await esperarLigaDeOrigen(e.cuenta.propietario, nota, DEPOSITO_DE_CAJA);
  });

  it('la nota ligada toma el concepto del depósito de efectivo', async () => {
    const deposito = await depositar('17.00');
    const nota = await notaDeCredito('17.00');
    await confirmar(deposito, { movimientoDeBancoId: nota });

    const [fila] = await comoPropietario<{ clave: string }>(
      'select c.clave_de_sistema as clave from bancos.movimientos m join bancos.conceptos c on c.id = m.concepto_id where m.id = $1',
      [nota],
    );

    expect(fila?.clave).toBe('deposito_de_efectivo_cobrado');
  });

  it('una nota que espera su cobro no se liga ni se ofrece', async () => {
    const deposito = await depositar('19.00');
    const nota = await notaDeCredito('19.00');
    await comoPropietario(
      `update bancos.movimientos set concepto_id = (select c.id from bancos.conceptos c
         where c.clave_de_sistema = 'cobro_a_cliente' and c.empresa_id = bancos.movimientos.empresa_id) where id = $1`,
      [nota],
    );

    const ofrecidas = await e.encargado.get(`${MOVIMIENTOS}/${deposito}/notas-para-confirmar`);
    const respuesta = await confirmar(deposito, { movimientoDeBancoId: nota });

    expect(JSON.stringify(ofrecidas.cuerpo)).not.toContain(nota);
    expect(respuesta.estado).toBe(422);
    expect((await e.encargado.get(`${MOVIMIENTOS}/${deposito}`)).cuerpo.confirmacion).toBe('en_transito');
  });

  it('quien opera Bancos sin acceso a la caja tampoco puede tocar la nota ni ligarla a otro depósito', async () => {
    const contador = await crearUsuarioConPermisos(entorno, e.cuenta, {
      nombres: 'Contador',
      apellidos: 'Bancos',
      permisos: ['bancos.notas.ver', 'bancos.notas.anular', 'bancos.notas.eliminar'],
    });
    const deposito = await depositar('17.00');
    const nota = await notaDeCredito('17.00');
    await confirmar(deposito, { movimientoDeBancoId: nota });

    const anulada = await contador.post(`/api/bancos/notas/${nota}/anular`, { motivo: 'Por error' });

    expect(anulada.cuerpo.error.codigo).toBe('movimiento_de_un_deposito_de_caja');
    const otro = await depositar('17.00');
    const repetida = await e.encargado.post(`${MOVIMIENTOS}/${otro}/confirmar`, { movimientoDeBancoId: nota });
    expect(repetida.cuerpo.error.codigo).toBe('nota_de_bancos_no_sirve');
  });

  it('una misma nota no confirma dos depósitos', async () => {
    const nota = await notaDeCredito('5.00');
    const primero = await depositar('5.00');
    const segundo = await depositar('5.00');
    await confirmar(primero, { movimientoDeBancoId: nota });

    const repetida = await confirmar(segundo, { movimientoDeBancoId: nota });

    expect(repetida.estado).toBe(422);
    expect(repetida.cuerpo.error.codigo).toBe('nota_de_bancos_no_sirve');
  });

  it('una nota de otro monto no sirve', async () => {
    const deposito = await depositar('30.00');
    const nota = await notaDeCredito('31.00');

    const respuesta = await confirmar(deposito, { movimientoDeBancoId: nota });

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('nota_de_bancos_no_sirve');
  });

  it('un movimiento que no existe no sirve y el depósito sigue en tránsito', async () => {
    const deposito = await depositar('6.00');

    const respuesta = await confirmar(deposito, { movimientoDeBancoId: crypto.randomUUID() });

    expect(respuesta.cuerpo.error.codigo).toBe('nota_de_bancos_no_sirve');
    expect((await e.encargado.get(`${MOVIMIENTOS}/${deposito}`)).cuerpo.confirmacion).toBe('en_transito');
  });
});

describe('lo que Bancos exige para confirmar', () => {
  it('sin datos de Bancos se rechaza con su código', async () => {
    const respuesta = await confirmar(await depositar('7.00'), {});

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('deposito_se_confirma_en_bancos');
  });

  it('la cuenta y la nota juntas se rechazan', async () => {
    const respuesta = await confirmar(await depositar('9.00'), {
      cuentaBancariaId,
      movimientoDeBancoId: crypto.randomUUID(),
    });

    expect(respuesta.estado).toBe(400);
    expect(respuesta.cuerpo.error.codigo).toBe('datos_de_bancos_contradictorios');
  });

  it('una cuenta bancaria inexistente se rechaza sin confirmar nada', async () => {
    const deposito = await depositar('11.00');

    const respuesta = await confirmar(deposito, { cuentaBancariaId: crypto.randomUUID() });

    expect(respuesta.estado).toBeGreaterThanOrEqual(400);
    expect((await e.encargado.get(`${MOVIMIENTOS}/${deposito}`)).cuerpo.confirmacion).toBe('en_transito');
  });
});
