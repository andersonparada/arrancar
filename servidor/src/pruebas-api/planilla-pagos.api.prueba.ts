import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { esperarLigaDeOrigen } from './soporte/ligas-de-bancos.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { auditoriaDe, cuentaConChequera, desgloseDe, operadorDeLaCuenta } from './soporte/ordenes-de-bancos.js';
import { RUTA_DE_PLANILLAS, prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import {
  PERMISOS_DE_PAGOS,
  RUTA_DE_PAGOS,
  RUTA_DE_RETIROS,
  darCuentaBancaria,
  estadoDe,
  planillaAprobada,
  fijarTopeDeRetiros,
} from './planilla-pagos.soporte.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let aprobador: ClienteApi;
let pagador: ClienteApi;
let sinMontos: ClienteApi;
let semana = 0;

beforeAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de prueba'`, []);
  const alta = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: 'Acuerdo de prueba',
  });
  if (alta.estado !== 201) throw new Error(`Cifra: ${alta.estado} ${JSON.stringify(alta.cuerpo)}`);
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Pagos',
    usuario: 'propietariopagos',
    modulos: ['terceros', 'planilla', 'bancos'],
  });
  await fijarTopeDeRetiros(entorno, cuenta.empresaId, 'sin_tope');
  escenario = await prepararPlanilla(cuenta);
  await darCuentaBancaria(cuenta, escenario.trabajadorId);
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'De pagos',
    permisos: [...PERMISOS_DE_PAGOS, 'planilla.montos.ver', 'planilla.planillas.aprobar'],
  });
  pagador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Pagador',
    apellidos: 'De planilla',
    permisos: [...PERMISOS_DE_PAGOS, 'planilla.montos.ver', 'planilla.pagos.ver', 'planilla.pagos.pagar'],
  });
  sinMontos = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Sin montos',
    apellidos: 'De pagos',
    permisos: [...PERMISOS_DE_PAGOS, 'planilla.pagos.ver', 'planilla.pagos.pagar'],
  });
});

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de prueba'`, []);
});

const conceptoDelMovimiento = async (movimientoId: string) =>
  (
    await comoPropietario<{ clave: string }>(
      `select c.clave_de_sistema as clave from bancos.movimientos m
         join bancos.conceptos c on c.id = m.concepto_id where m.id = $1`,
      [movimientoId],
    )
  )[0]?.clave;

const nuevaPlanilla = () => planillaAprobada(cuenta, { escenario, semana: semana++, aprobador });

/** Cada pago sale de una cuenta nueva con saldo de sobra, así las pruebas no dependen unas de otras. */
const transferir = async (reciboIds: string[], cliente: ClienteApi = pagador) => {
  const nombre = `Cuenta ${semana}-${Math.random()}`;
  const { cuentaBancariaId } = await cuentaConChequera(cuenta.propietario, nombre, '50000.00');
  return cliente.post(`${RUTA_DE_PAGOS}/transferencia`, { reciboIds, cuentaBancariaId });
};

describe('pagar una planilla por transferencia', () => {
  it('paga el neto, deja la planilla pagada y reparte el movimiento en Bancos', async () => {
    const { planillaId, reciboId, netoCentavos } = await nuevaPlanilla();

    const respuesta = await transferir([reciboId]);

    expect(respuesta.estado).toBe(201);
    expect(respuesta.cuerpo).toMatchObject({ forma: 'transferencia', estado: 'vigente' });
    expect(Math.round(Number(respuesta.cuerpo.monto) * 100)).toBe(netoCentavos);
    expect(await estadoDe(planillaId)).toEqual({ planilla: 'pagada', recibo: 'pagado' });
    expect(await conceptoDelMovimiento(respuesta.cuerpo.movimientoId)).toBe('pago_de_planilla');
    expect(await desgloseDe(respuesta.cuerpo.movimientoId)).toEqual([]);
    // Bancos no ofrece anularlo: se anula desde Planilla (QA-R2).
    const nota = await cuenta.propietario.get(`/api/bancos/notas/${respuesta.cuerpo.movimientoId as string}`);
    expect(nota.cuerpo).toMatchObject({
      puedeAnular: false,
      ligas: [{ modulo: 'planilla', clase: 'origen', situacion: 'vigente', documentos: [] }],
    });
  });

  it('la planilla pagada dice el día de la entrega; sin pagar, solo la fecha prevista', async () => {
    const { planillaId, reciboId } = await nuevaPlanilla();
    const ficha = () => cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${planillaId}`);

    expect((await ficha()).cuerpo.entrega).toBeUndefined();
    const pago = await transferir([reciboId]);

    expect((await ficha()).cuerpo.entrega).toEqual({ fecha: pago.cuerpo.fecha, varias: false });
  });

  it('no paga dos veces el mismo recibo', async () => {
    const { reciboId } = await nuevaPlanilla();
    await transferir([reciboId]);

    const otra = await transferir([reciboId]);

    expect(otra.estado).toBe(422);
    expect(otra.cuerpo.error.codigo).toBe('recibo_ya_pagado');
  });

  it('exige ver montos', async () => {
    const { reciboId } = await nuevaPlanilla();

    const respuesta = await transferir([reciboId], sinMontos);

    expect(respuesta.estado).toBe(400);
    expect(respuesta.cuerpo.error.codigo).toBe('montos_sin_permiso');
  });

  it('anular el pago deja el recibo pendiente y la planilla aprobada, con su rastro', async () => {
    const { planillaId, reciboId } = await nuevaPlanilla();
    const pago = (await transferir([reciboId])).cuerpo;

    const motivo = { motivo: 'Se pagó a otra cuenta' };

    await esperarLigaDeOrigen(cuenta.propietario, pago.movimientoId, { modulo: 'planilla' });
    const sinPermiso = await pagador.post(`${RUTA_DE_PAGOS}/${pago.id}/anular`, motivo);
    const anulado = await cuenta.propietario.post(`${RUTA_DE_PAGOS}/${pago.id}/anular`, motivo);

    expect(sinPermiso.estado).toBe(403);
    expect(anulado.estado).toBe(200);
    expect(anulado.cuerpo.estado).toBe('anulado');
    expect(await estadoDe(planillaId)).toEqual({ planilla: 'aprobada', recibo: 'pendiente' });
    expect((await auditoriaDe(pago.id)).map((fila) => fila.accion)).toEqual(
      expect.arrayContaining(['pagar', 'anular']),
    );
  });

  it('una planilla con pagos vigentes no se anula', async () => {
    const { planillaId, reciboId } = await nuevaPlanilla();
    await transferir([reciboId]);

    const respuesta = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/anular`, {
      motivo: 'Error de captura en la planilla',
    });

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('planilla_con_pagos');
  });

  it('el archivo de la banca pide ver las cuentas', async () => {
    const { reciboId } = await nuevaPlanilla();
    const pago = (await transferir([reciboId])).cuerpo;

    const sinCuentas = await pagador.get(`${RUTA_DE_PAGOS}/${pago.id}/archivo-de-banca`);
    const completo = await cuenta.propietario.get(`${RUTA_DE_PAGOS}/${pago.id}/archivo-de-banca`);

    expect(sinCuentas.estado).toBe(403);
    expect(completo.estado).toBe(200);
    expect(completo.cuerpo).toMatchObject({ registros: 1, renglones: [{ numeroDeCuenta: '3012345678' }] });
  });

  it('el archivo de la banca avisa si la cuenta cambió después del pago', async () => {
    const { reciboId } = await nuevaPlanilla();
    const pago = (await transferir([reciboId])).cuerpo;
    await comoPropietario(
      `update planilla.trabajadores set numero_de_cuenta = '9998887776', cuenta_cambiada_en = now() where id = $1`,
      [escenario.trabajadorId],
    );

    const archivo = await cuenta.propietario.get(`${RUTA_DE_PAGOS}/${pago.id}/archivo-de-banca`);
    await darCuentaBancaria(cuenta, escenario.trabajadorId);

    expect(archivo.estado).toBe(200);
    expect(archivo.cuerpo.renglones[0].numeroDeCuenta).toBe('9998887776');
    expect(archivo.cuerpo.avisos).toEqual([expect.objectContaining({ codigo: 'cuenta_cambiada_despues_del_pago' })]);
  });
});

describe('reintentos con clave de idempotencia', () => {
  it('abrir un retiro dos veces con la misma clave abre uno solo', async () => {
    const { chequeraId } = await cuentaConChequera(cuenta.propietario, `Retiro ${semana}-${Math.random()}`, '50000.00');
    const custodioUsuarioId = (await operadorDeLaCuenta(cuenta)).usuarioId;
    const pedido = {
      forma: 'cheque',
      chequeraId,
      monto: '300.00',
      custodioUsuarioId,
      claveDeIdempotencia: randomUUID(),
    };

    const primero = await cuenta.propietario.post(RUTA_DE_RETIROS, pedido);
    const segundo = await cuenta.propietario.post(RUTA_DE_RETIROS, pedido);

    expect(primero.estado).toBe(201);
    expect(segundo.cuerpo.id).toBe(primero.cuerpo.id);
    const [fila] = await comoPropietario<{ total: string }>(
      `select count(*) as total from planilla.retiros_de_efectivo where empresa_id = $1`,
      [cuenta.empresaId],
    );
    expect(Number(fila?.total)).toBe(1);
  });

  it('transferir dos veces con la misma clave paga una sola vez', async () => {
    const { reciboId } = await nuevaPlanilla();
    const { cuentaBancariaId } = await cuentaConChequera(
      cuenta.propietario,
      `Idem ${semana}-${Math.random()}`,
      '50000.00',
    );
    const pedido = { reciboIds: [reciboId], cuentaBancariaId, claveDeIdempotencia: randomUUID() };

    const primero = await pagador.post(`${RUTA_DE_PAGOS}/transferencia`, pedido);
    const segundo = await pagador.post(`${RUTA_DE_PAGOS}/transferencia`, pedido);

    expect(primero.estado).toBe(201);
    expect(segundo.cuerpo.id).toBe(primero.cuerpo.id);
  });
});
