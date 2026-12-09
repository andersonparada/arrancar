/**
 * MM-B2: la moneda de la cuenta y las notas y cheques en una cuenta en dólares (diseño de Multimoneda §7.2 puntos 1 y 2).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { BancosEnDolares, HOY } from './soporte/bancos-en-dolares.js';

const entorno = usarEntornoApi();
let e: BancosEnDolares;

beforeAll(async () => {
  e = await BancosEnDolares.preparar(entorno, 'bmmr');
});

afterAll(() => e?.limpiar());

describe('la moneda de la cuenta', () => {
  it('se estrena en dólares con Multimoneda activo y el listado la trae', async () => {
    const { id } = await e.cuentaEn('USD');

    expect((await e.cuentaDe(id)).moneda).toBe('USD');
    const lista = (await e.propietario.get('/api/bancos/cuentas-bancarias')).cuerpo;
    expect(lista.find((cuenta: { id: string }) => cuenta.id === id).moneda).toBe('USD');
  });

  it('sin moneda es en quetzales', async () => {
    const { id } = await e.cuentaEn('GTQ');

    expect((await e.cuentaDe(id)).moneda).toBe('GTQ');
  });

  it('con Multimoneda inactivo solo se estrena en quetzales', async () => {
    const banco = await e.sin.propietario.post('/api/bancos/bancos', {
      nombre: 'Banco sin MM',
      observaciones: null,
      activo: true,
    });
    const respuesta = await e.sin.propietario.post('/api/bancos/cuentas-bancarias', {
      nombre: 'Cuenta en dólares',
      bancoId: banco.cuerpo.id as string,
      numero: 'sin-mm',
      tipo: 'monetaria',
      moneda: 'USD',
      observaciones: null,
      activo: true,
    });

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('moneda_no_disponible');
  });

  it('cambia sin movimientos y queda auditado; con movimientos, no', async () => {
    const { id } = await e.cuentaEn('GTQ');
    const actual = await e.cuentaDe(id);
    const cuerpo = { ...actual, moneda: 'USD' };
    const cambio = await e.propietario.put(`/api/bancos/cuentas-bancarias/${id}`, cuerpo);
    expect(cambio.estado, JSON.stringify(cambio.cuerpo)).toBe(200);
    expect(cambio.cuerpo.moneda).toBe('USD');
    const auditoria = await comoPropietario<{ accion: string; recurso: string }>(
      'select accion, recurso from core.auditoria where registro_id = $1',
      [id],
    );
    expect(auditoria).toEqual([{ accion: 'corregir', recurso: 'bancos.cuentas-bancarias' }]);

    expect((await e.nota(id)).estado).toBe(201);
    const otra = await e.propietario.put(`/api/bancos/cuentas-bancarias/${id}`, { ...cuerpo, moneda: 'GTQ' });
    expect(otra.estado).toBe(409);
    expect(otra.cuerpo.error.codigo).toBe('moneda_de_cuenta_con_movimientos');
  });
});

describe('notas en una cuenta en dólares', () => {
  it('guardan el tipo de la fecha y el equivalente; el saldo sigue en dólares', async () => {
    const { id } = await e.cuentaEn('USD');

    const creada = await e.nota(id, { monto: '100.00' });

    expect(creada.estado).toBe(201);
    expect(creada.cuerpo).toMatchObject({
      moneda: 'USD',
      monto: '100.00',
      montoEnQuetzales: '750.00',
      fechaDelTipoDeCambio: HOY,
    });
    expect(Number(creada.cuerpo.tipoDeCambio)).toBe(7.5);
    expect((await e.cuentaDe(id)).saldo).toBe('100.00');
  });

  it('corregir el monto vuelve a calcular el equivalente', async () => {
    const { id } = await e.cuentaEn('USD');
    const creada = await e.nota(id, { monto: '100.00' });
    const corregida = await e.propietario.put(`/api/bancos/notas/${creada.cuerpo.id}`, {
      cuentaBancariaId: id,
      tipo: 'credito',
      fecha: HOY,
      monto: '200.00',
      referencia: null,
      beneficiario: null,
      observaciones: null,
      conceptoId: e.conceptoId,
    });

    expect(corregida.estado, JSON.stringify(corregida.cuerpo)).toBe(200);
    expect(corregida.cuerpo).toMatchObject({ monto: '200.00', montoEnQuetzales: '1500.00' });
  });

  it('el inverso de una anulación deshace el mismo valor en quetzales', async () => {
    const { id } = await e.cuentaEn('USD');
    const creada = await e.nota(id, { monto: '100.00' });

    const anulada = await e.propietario.post(`/api/bancos/notas/${creada.cuerpo.id}/anular`, {
      motivo: 'Error de captura',
    });

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    const lista = (await e.propietario.get('/api/bancos/notas')).cuerpo;
    const inverso = lista.find((n: { revierteAId: string | null }) => n.revierteAId === creada.cuerpo.id);
    expect(inverso).toMatchObject({ tipo: 'debito', moneda: 'USD', montoEnQuetzales: '750.00' });
  });

  it('sin tipo publicado para la fecha pide a soporte cargarlo', async () => {
    const { id } = await e.cuentaEn('USD');

    const respuesta = await e.nota(id, { fecha: '2020-01-15' });

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('tipo_de_cambio_no_disponible');
  });
});

describe('cheques en una cuenta en dólares', () => {
  async function emitir(cuenta: { id: string }, fecha: string) {
    const siguiente = await e.propietario.get(`/api/bancos/cuentas-bancarias/${cuenta.id}/siguiente-cheque`);
    return e.propietario.post(`/api/bancos/cheques/${siguiente.cuerpo.id}/emitir`, {
      fecha,
      monto: '200.00',
      beneficiario: 'Proveedor S.A.',
      noNegociable: true,
      conceptoId: e.conceptoId,
      referencia: null,
      observaciones: null,
    });
  }

  it('guardan el tipo de su fecha y su equivalente', async () => {
    const cuenta = await e.cuentaConDolares();

    const respuesta = await emitir(cuenta, HOY);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo).toMatchObject({ moneda: 'USD', monto: '200.00', montoEnQuetzales: '1500.00' });
  });

  it('un cheque posfechado no se permite', async () => {
    const cuenta = await e.cuentaConDolares();
    const manana = new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10);

    const respuesta = await emitir(cuenta, manana);

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('posfechado_en_moneda_extranjera');
  });
});
