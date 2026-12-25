/** Las cifras de la «Empresa B» de CXC-DG (apartado 12): depositar, anular después, anotar tarde y corregir. */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  anularSinCaja,
  autorizarCorreccion,
  contado,
  DEPOSITOS,
  guardadoAl,
  prepararGuardado,
  reciboDirecto,
  reporte,
  sinDepositar,
  viajarA,
  type EscenarioDeGuardado,
} from './soporte/escenario-de-dinero-guardado.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { rellenarDeNuevo } from './soporte/relleno-de-migracion.js';
import { VENTAS } from './ventas-y-cobros.soporte.js';
import { crearCuentaBancaria, saldoDe, terminarConciliacionConSaldo } from './soporte/escenarios-de-bancos.js';

const entorno = usarEntornoApi();
let e: EscenarioDeGuardado;
let cuentaBancariaId: string;
let rc11: string;
let cv11: { id: string; total: string };
let delQuince: { id: string };
let rc10: string;

const sesiones = () => [e.dueno, e.autoriza.cliente];
const ir = (fecha: string) => viajarA(fecha, sesiones());

const depositar = (cuerpo: Record<string, unknown>) => e.dueno.post(DEPOSITOS, { cuentaBancariaId, ...cuerpo });

async function depositado(cuerpo: Record<string, unknown>) {
  const respuesta = await depositar(cuerpo);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo;
}

const anularDeposito = async (id: string) => {
  const respuesta = await e.dueno.post(`${DEPOSITOS}/${id}/anular`, { motivo: 'Sigue la prueba' });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
};

beforeAll(async () => {
  e = await prepararGuardado(entorno, {
    nombre: 'GuardadoConBancos',
    modulos: ['terceros', 'cuentas-por-cobrar', 'bancos'],
    desde: '2026-12-01',
  });
  cuentaBancariaId = await crearCuentaBancaria(e.dueno, 'Cuenta de la empresa B');
  await ir('2026-12-03');
  rc10 = await reciboDirecto(e, '500.00');
  await ir('2026-12-09');
  rc11 = await reciboDirecto(e, '800.00');
  await ir('2026-12-11');
  await contado(e, 300);
  cv11 = await contado(e, 450);
});

afterAll(() => {
  vi.useRealTimers();
});

describe('empresa B: un depósito con las ventas de contado y una anulación posterior', () => {
  it('el 14 el resto son las ventas; el 15 se deposita RC-10 con Q600.00 y un faltante de Q5.00', async () => {
    await ir('2026-12-14');
    expect((await sinDepositar(e)).ventasYOtros).toBe('750.00');

    await ir('2026-12-15');
    delQuince = await depositado({
      cobroIds: [rc10],
      montoSinRecibo: '600.00',
      montoDepositado: '1095.00',
      motivoDeDiferencia: 'Faltó',
    });

    expect(delQuince).toMatchObject({ totalDeRecibos: '1100.00', diferencia: '-5.00' });
    const pendientes = await sinDepositar(e);
    expect(pendientes.ventasYOtros).toBe('150.00');
    expect(pendientes.ventasYOtrosPorTramo).toMatchObject({ de_3_a_7_dias: '150.00' });
  });

  it('el 08 de enero se anula CV-11 en efectivo y el resto queda en -300.00', async () => {
    await ir('2027-01-08');
    await anularSinCaja(e, { venta: cv11, devueltoCon: 'efectivo' });

    expect((await sinDepositar(e)).ventasYOtros).toBe('-300.00');
    expect(await guardadoAl(e, '2026-12-31')).toEqual({ efectivo: '950.00', cheques: '0.00' });
  });

  it('RC-11 se deposita con motivo y exceso 300.00; sin motivo, no; con el resto negativo, sin exceso', async () => {
    const rc = { cobroIds: [rc11] };
    // Se llevan 400.00 del recibo de 800.00: 300.00 ya se habían usado y 100.00 siguen guardados.
    const parcial = await depositado({ ...rc, montoSinRecibo: '-400.00', montoDepositado: '400.00' });
    expect(parcial).toMatchObject({ totalDeRecibos: '400.00', diferencia: '0.00', excesoSobreLoGuardado: '0.00' });
    expect((await guardadoAl(e, '2027-01-08')).efectivo).toBe('100.00');
    expect((await sinDepositar(e)).ventasYOtros).toBe('100.00');
    await anularDeposito(parcial.id);
    expect((await sinDepositar(e)).ventasYOtros).toBe('-300.00');
    const sinMotivo = await depositar({ ...rc, montoDepositado: '800.00' });
    expect(sinMotivo.estado).toBe(400);

    const conResto = await depositado({ ...rc, montoSinRecibo: '-300.00', montoDepositado: '500.00' });
    expect(conResto).toMatchObject({ totalDeRecibos: '500.00', excesoSobreLoGuardado: '0.00' });
    await anularDeposito(conResto.id);

    const conExceso = await depositado({ ...rc, montoDepositado: '800.00', motivoDeExceso: 'Era dinero aparte' });
    expect(conExceso).toMatchObject({ excesoSobreLoGuardado: '300.00' });
    expect((await guardadoAl(e, '2027-01-08')).efectivo).toBe('-300.00');
    await anularDeposito(conExceso.id);
  });

  it('el 20, anotar tarde no pasa de 400.00 porque lo demás es de RC-11; el mínimo de 30 días es 500.00', async () => {
    await ir('2027-01-20');
    await contado(e, 700);
    const tarde = { fecha: '2026-12-14', motivoDeExceso: 'Se anotó tarde' };
    const deMas = await depositar({ ...tarde, montoSinRecibo: '400.01', montoDepositado: '400.01' });
    expect(deMas.cuerpo.error.codigo).toBe('sin_recibo_sobre_el_tope');
    expect(deMas.cuerpo.error.mensaje).toContain('400.00');

    expect((await sinDepositar(e)).sinSalirEn30Dias).toBe('500.00');
  });

  it('el 21 se deposita RC-11 con 200.00; enero cuadra, el faltante sale una vez y nada se pierde', async () => {
    await ir('2027-01-21');
    await depositado({ cobroIds: [rc11], montoSinRecibo: '200.00', montoDepositado: '1000.00' });

    const enero = await reporte(e, '2027-01-01', '2027-01-31');
    expect(enero.dineroGuardado.saldoAnterior.efectivo).toBe('950.00');
    expect(enero.dineroGuardado.saldoFinal.efectivo).toBe('200.00');
    const diciembre = await reporte(e, '2026-12-01', '2026-12-31');
    expect(diciembre.control.faltantesAlDepositar).toEqual({ cantidad: 1, total: '5.00' });
    expect(diciembre.revision.faltantesPorPersona).toEqual([expect.objectContaining({ total: '5.00' })]);
    expect(diciembre.revision.salidaAlDepositar).toEqual({
      ...{ salio: '1100.00', depositado: '1095.00' },
      ...{ faltante: '5.00', sobrante: '0.00' },
    });
    expect(enero.control.faltantesAlDepositar.cantidad).toBe(0);
    // Guardado 950.00 + Bancos 1,095.00 + faltante 5.00 = 2,050.00 (la cuenta abrió con 1,000.00 y enero sumó 1,000.00).
    expect(await saldoDe(e.dueno, cuentaBancariaId)).toBe('3095.00');
  });

  it('lo anotado después del corte con fecha anterior sale aparte', async () => {
    // `creado_en` es la hora real de la base: todo lo de la prueba se anotó después del 5 de diciembre.
    const { revision } = await reporte(e, '2026-12-01', '2026-12-05');

    expect(revision.registradoDespuesDelCorte).toEqual([
      expect.objectContaining({ fecha: '2026-12-03', tipo: 'recibo', monto: '500.00' }),
    ]);
  });
});

describe('empresa B: corregir el depósito del 15 de diciembre', () => {
  /** El depósito vigente que reemplazó al del 15. */
  let vigente: string;

  async function corregir(cambios: Record<string, unknown>, conOtraPersona = false) {
    const pedido = {
      ...{ cuentaBancariaId, cobroIds: [rc10], fecha: '2026-12-15', montoSinRecibo: '600.00' },
      ...{ montoDepositado: '1100.00', motivoDeCorreccion: 'Boleta equivocada', ...cambios },
    };
    const sola = await e.dueno.post(`${DEPOSITOS}/${vigente}/corregir`, pedido);
    if (!conOtraPersona) return sola;
    expect(sola.cuerpo.error.codigo).toBe('autorizacion_requerida');
    const autorizacionId = await autorizarCorreccion(e, { depositoId: vigente, ...pedido });
    return e.dueno.post(`${DEPOSITOS}/${vigente}/corregir`, { ...pedido, autorizacionId });
  }

  async function corregido(cambios: Record<string, unknown>, conOtraPersona = false) {
    const respuesta = await corregir(cambios, conOtraPersona);
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    vigente = respuesta.cuerpo.id;
    return respuesta.cuerpo;
  }

  const al31 = async () => (await guardadoAl(e, '2026-12-31')).efectivo;

  it('la boleta se corrige sin otra persona; la fecha y el total, con otra', async () => {
    vigente = delQuince.id;
    expect(await corregido({ referencia: 'B-2' })).toMatchObject({ fecha: '2026-12-15', totalDeRecibos: '1100.00' });
    expect(await al31()).toBe('950.00');

    expect(await corregido({ fecha: '2026-12-14' }, true)).toMatchObject({ fecha: '2026-12-14' });
    expect(await al31()).toBe('950.00');
    expect((await guardadoAl(e, '2026-12-14')).efectivo).toBe('950.00');

    const soloRc10 = { fecha: '2026-12-14', montoSinRecibo: '0.00', montoDepositado: '500.00' };
    expect(await corregido(soloRc10, true)).toMatchObject({ totalDeRecibos: '500.00' });
    expect(await al31()).toBe('1550.00');
    await corregido({}, true);
  });

  it('con diciembre conciliado la reversa y el nuevo llevan la fecha de hoy, y el corte no cambia', async () => {
    const iniciada = await e.dueno.post('/api/bancos/conciliaciones', { cuentaBancariaId, anio: 2026, mes: 12 });
    expect(iniciada.estado, JSON.stringify(iniciada.cuerpo)).toBe(201);
    expect((await terminarConciliacionConSaldo(e.dueno, iniciada.cuerpo.id)).estado).toBe(200);
    const conciliador = await crearUsuarioConPermisos(entorno, e.cuenta, {
      nombres: 'Carla',
      apellidos: 'Concilia',
      permisos: ['bancos.conciliaciones.ver', 'bancos.conciliaciones.autorizar'],
    });
    expect((await conciliador.post(`/api/bancos/conciliaciones/${iniciada.cuerpo.id}/autorizar`, {})).estado).toBe(200);
    const antes = await al31();

    const nuevo = await corregido({ referencia: 'B-3' });

    expect(nuevo).toMatchObject({ fecha: '2027-01-21' });
    expect(await al31()).toBe(antes);
    const enero = await reporte(e, '2027-01-01', '2027-01-31');
    expect(enero.depositosPorRevisar.at(-1)).toMatchObject({ totalAnterior: '1100.00', depositadoAnterior: '1100.00' });
  });
});

describe('empresa B: lo que ve cada quien y lo ya guardado', () => {
  it('cuánto pasó de lo guardado no sale para quien solo ve los cobros', async () => {
    const lector = await crearUsuarioConPermisos(entorno, e.cuenta, {
      nombres: 'Lola',
      apellidos: 'Lee',
      permisos: ['cuentas-por-cobrar.cobros.ver'],
    });
    const { filas } = (await lector.get(DEPOSITOS)).cuerpo;
    const ficha = (await lector.get(`${DEPOSITOS}/${delQuince.id}`)).cuerpo;

    for (const deposito of [filas[0], ficha]) {
      expect(deposito).toHaveProperty('totalDeRecibos');
      expect(deposito).not.toHaveProperty('excesoSobreLoGuardado');
      expect(deposito).not.toHaveProperty('sobreElTopeDeHoy');
    }
    expect((await e.dueno.get(`${DEPOSITOS}/${delQuince.id}`)).cuerpo).toHaveProperty('excesoSobreLoGuardado', '0.00');
  });

  it('al anular una venta se sabe si su efectivo quizá ya se depositó', async () => {
    const venta = await contado(e, 100);
    const antes = async () => (await e.dueno.get(`${VENTAS}/${venta.id}/anulacion`)).cuerpo.efectivoNoAlcanza;
    expect(await antes()).toBe(false);

    const tope = (await e.dueno.get(`${DEPOSITOS}/tope`)).cuerpo.montoSinRecibo;
    await depositado({ montoSinRecibo: tope, montoDepositado: tope });

    expect(await antes()).toBe(true);
  });

  it('la migración de la reversa toma la fecha del inverso de Bancos', async () => {
    const consulta = `select id, fecha_de_reversa::text as reversa from cuentas_por_cobrar.depositos_de_efectivo
      where estado = 'anulado' and empresa_id = '${e.cuenta.empresaId}' order by id`;
    const antes = await comoPropietario(consulta, []);

    const despues = await rellenarDeNuevo({
      migracion: '0036_cxc_dg_a_deposito.sql',
      tabla: 'depositos_de_efectivo',
      restriccion: 'depositos_de_efectivo_fecha_de_reversa_coherente',
      disparador: 'anotar_fecha_de_reversa',
      columna: 'fecha_de_reversa',
      consulta,
    });

    expect(antes.length).toBeGreaterThan(0);
    expect(despues).toEqual(antes);
  });
});
