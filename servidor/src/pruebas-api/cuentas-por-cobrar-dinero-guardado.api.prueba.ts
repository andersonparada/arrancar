/**
 * CXC-DG-A: el depósito lleva también las ventas de contado sin caja, con su tope; al anular la venta o el depósito el
 * saldo de dinero guardado vuelve a cuadrar.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearCuentaBancaria } from './soporte/escenarios-de-bancos.js';
import { AUTORIZACIONES, autorizarVenta, P, VENTAS, ventaDe } from './ventas-y-cobros.soporte.js';
import { CONTRASENA_DE_PRUEBA } from './soporte/escenarios.js';
import {
  anular,
  auditoria,
  crearPersona,
  darCaja,
  deCien,
  funciones,
  prepararVcj8,
  type EscenarioVcj8,
} from './ventas-vcj8.soporte.js';

const entorno = usarEntornoApi();
const DEPOSITOS = `/api/${P}/depositos-de-efectivo`;
let e: EscenarioVcj8;
let cuentaBancariaId: string;
let otraPersona: string;

beforeAll(async () => {
  e = await prepararVcj8(entorno, 'DineroGuardado', ['terceros', 'cuentas-por-cobrar', 'bancos']);
  await funciones(e.cuenta.empresaId, { caja: false });
  cuentaBancariaId = await crearCuentaBancaria(e.dueno, 'Cuenta del guardado');
  const autoriza = await crearPersona(entorno, e, {
    nombres: 'Berta',
    permisos: ['ventas.anular', 'cajas.ver', 'cobros.depositar-efectivo', 'cobros.anular-deposito-de-efectivo'],
  });
  await darCaja(entorno, e, { usuarioId: autoriza.id, cajaIds: [e.cajaDirectaId] });
  otraPersona = autoriza.usuario;
});

async function venderDeContado() {
  const solicitud = ventaDe(e, deCien(e, '100.00', { cajaId: e.cajaDirectaId }));
  // La caja directa nace con tope Q0.00: se autoriza lo que se recibe.
  const autorizacionDeCobroDirectoId = await autorizarVenta(e, {
    ...{ accion: 'cobro_directo_sobre_tope', cajaId: e.cajaDirectaId, solicita: e.dueno },
    ...{ referencia: solicitud.claveDeIdempotencia, montoEnCentavos: 10_000 },
  });
  const respuesta = await e.dueno.post(VENTAS, { ...solicitud, autorizacionDeCobroDirectoId });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo as { id: string; total: string };
}

const tope = async () => (await e.dueno.get(`${DEPOSITOS}/tope`)).cuerpo.montoSinRecibo;

const depositar = (montoSinRecibo: string, cambios: Record<string, unknown> = {}) =>
  e.dueno.post(DEPOSITOS, { cuentaBancariaId, montoSinRecibo, montoDepositado: montoSinRecibo, ...cambios });

describe('depositar las ventas de contado sin caja', () => {
  it('el tope es lo vendido; se deposita sin recibos, no dos veces, y anular lo devuelve', async () => {
    expect(await tope()).toBe('0.00');
    await venderDeContado();
    await venderDeContado();
    expect(await tope()).toBe('200.00');

    const deMas = await depositar('200.01');
    expect(deMas.cuerpo.error.codigo).toBe('sin_recibo_sobre_el_tope');
    const deposito = await depositar('150.00');
    expect(deposito.estado, JSON.stringify(deposito.cuerpo)).toBe(201);
    expect(deposito.cuerpo).toMatchObject({
      totalDeRecibos: '150.00',
      montoSinRecibo: '150.00',
      excesoSobreLoGuardado: '0.00',
      sobreElTopeDeHoy: '0.00',
      recibos: [],
    });
    // El resto que había es un saldo: queda en la auditoría y no sale en la API, que solo pide ver recibos.
    expect(deposito.cuerpo).not.toHaveProperty('habiaSinRecibo');
    expect((await e.dueno.get(DEPOSITOS)).cuerpo.filas[0]).not.toHaveProperty('habiaSinRecibo');
    const rastro = await auditoria(deposito.cuerpo.id);
    expect(rastro[0]?.anterior).toMatchObject({ habiaSinRecibo: '200.00' });
    expect(await tope()).toBe('50.00');
    expect((await depositar('50.01')).cuerpo.error.codigo).toBe('sin_recibo_sobre_el_tope');

    const anulado = await e.dueno.post(`${DEPOSITOS}/${deposito.cuerpo.id}/anular`, { motivo: 'Boleta equivocada' });
    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
    expect(await tope()).toBe('200.00');
  });

  it('la venta anulada deja de poder depositarse', async () => {
    const antes = Number(await tope());
    const venta = await venderDeContado();
    const respuesta = await anular({ ...e, usuarioDelEncargado: otraPersona }, venta, {
      cajaId: e.cajaDirectaId,
      solicita: e.dueno,
      cambios: { devolucion: { recibio: 'Cliente' } },
    });
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(Number(await tope())).toBe(antes);
  });

  it('un depósito sin nada que depositar se rechaza y la función no responde sin empresa', async () => {
    const vacio = await depositar('0.00', { montoDepositado: '1.00' });
    expect(vacio.cuerpo.error.codigo).toBe('deposito_sin_recibos');
    const filas = await comoPropietario(
      "select * from cuentas_por_cobrar.ventas_del_dinero_guardado(null, '2999-01-01')",
      [],
    );
    expect(filas).toEqual([]);
  });
});

describe('corregir un depósito', () => {
  let anterior: { id: string };

  const corregir = (cambios: Record<string, unknown>) =>
    e.dueno.post(`${DEPOSITOS}/${anterior.id}/corregir`, {
      ...{ cuentaBancariaId, montoSinRecibo: '150.00', montoDepositado: '150.00' },
      motivoDeCorreccion: 'Boleta equivocada',
      ...cambios,
    });

  const saldoGuardado = () => tope();

  it('la boleta se corrige sin otra persona y liga el nuevo con el anterior', async () => {
    const antes = Number(await saldoGuardado());
    anterior = (await depositar('150.00')).cuerpo;
    const nuevo = await corregir({ referencia: 'B-2' });
    expect(nuevo.estado, JSON.stringify(nuevo.cuerpo)).toBe(201);
    expect(nuevo.cuerpo).toMatchObject({ reemplazaAId: anterior.id, referencia: 'B-2', montoSinRecibo: '150.00' });
    expect((await e.dueno.get(`${DEPOSITOS}/${anterior.id}`)).cuerpo.estado).toBe('anulado');
    expect(Number(await saldoGuardado())).toBe(antes - 150);
    expect((await corregir({})).cuerpo.error.codigo).toBe('deposito_ya_anulado');
    anterior = nuevo.cuerpo;
  });

  it('quien no puede corregir no mide nada al pedir la autorización', async () => {
    // Quien solo vende no anula depósitos ni deposita.
    const respuesta = await e.sinControl.post(AUTORIZACIONES, {
      ...{ cajaId: e.cajaDirectaId, accion: 'corregir_deposito', usuario: otraPersona },
      contrasena: CONTRASENA_DE_PRUEBA,
      correccionDeDeposito: {
        ...{ depositoId: anterior.id, cuentaBancariaId, motivoDeCorreccion: 'x', cobroIds: [] },
        ...{ montoSinRecibo: '999999.00', montoDepositado: '999999.00' },
      },
    });
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(403);
    expect(respuesta.cuerpo.error.codigo).toBe('sin_permiso');
  });

  it('cambiar el total pide la autorización de otra persona, ligada a esa corrección', async () => {
    const cambios = { montoSinRecibo: '100.00', montoDepositado: '100.00' };
    expect((await corregir(cambios)).cuerpo.error.codigo).toBe('autorizacion_requerida');
    const cajaId = e.cajaDirectaId;
    const correccionDeDeposito = {
      ...{ depositoId: anterior.id, cuentaBancariaId, motivoDeCorreccion: 'Boleta equivocada', cobroIds: [] },
      ...cambios,
    };
    const autorizacion = await e.dueno.post(AUTORIZACIONES, {
      ...{ cajaId, accion: 'corregir_deposito', usuario: otraPersona, contrasena: CONTRASENA_DE_PRUEBA },
      correccionDeDeposito,
    });
    expect(autorizacion.estado, JSON.stringify(autorizacion.cuerpo)).toBe(201);
    const { autorizacionId } = autorizacion.cuerpo;
    const distinta = await corregir({ montoSinRecibo: '90.00', montoDepositado: '90.00', autorizacionId });
    expect(distinta.cuerpo.error.codigo).toBe('autorizacion_invalida');
    const nuevo = await corregir({ ...cambios, autorizacionId });
    expect(nuevo.estado, JSON.stringify(nuevo.cuerpo)).toBe(201);
    expect(nuevo.cuerpo.montoSinRecibo).toBe('100.00');
  });
});
