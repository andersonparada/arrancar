/**
 * TC-2: la cuenta de tipo tarjeta de crédito y las reglas de sus movimientos
 * (`docs/modulos/diseno-bancos-aprobaciones-tarjeta-y-cp-ap.md` §4.1 a §4.5).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { Operador } from '../modulos/core/compartido/aplicacion/operador.js';
import '../modulos/core/contratos/bancos.contratos.js';
import { mediador } from '../modulos/core/mediador/contexto.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { conceptoDeSistema, conceptoGeneral, crearCuentaBancaria, saldoDe } from './soporte/escenarios-de-bancos.js';
import { operadorDeLaCuenta } from './soporte/ordenes-de-bancos.js';

const entorno = usarEntornoApi();
const RUTA_CUENTAS = '/api/bancos/cuentas-bancarias';
let cuenta: CuentaDePrueba;
let operador: Operador;
let bancoId = '';
let monetariaId = '';
let tarjetaId = '';
let conceptoId = '';
let consecutivo = 0;

const datosDeTarjeta = (cambios: Record<string, unknown> = {}) => ({
  nombre: `Visa ${++consecutivo}`,
  bancoId,
  numero: `99887766${consecutivo}`,
  tipo: 'tarjeta_de_credito',
  ultimos4: '4242',
  limiteDeCredito: '500.00',
  diaDeCorte: 25,
  diasParaPagar: 20,
  observaciones: null,
  activo: true,
  ...cambios,
});

const cargo = (monto: string, cambios: Record<string, unknown> = {}) => ({
  cuentaBancariaId: tarjetaId,
  tipo: 'debito',
  fecha: '2026-02-10',
  monto,
  referencia: null,
  beneficiario: 'Comercio de prueba',
  observaciones: null,
  conceptoId,
  ...cambios,
});

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Tarjetas', usuario: 'propietariotarjetas', modulos: ['bancos'] });
  operador = await operadorDeLaCuenta(cuenta);
  monetariaId = await crearCuentaBancaria(cuenta.propietario, 'Monetaria de tarjetas');
  bancoId = (await cuenta.propietario.get(`${RUTA_CUENTAS}/${monetariaId}`)).cuerpo.bancoId;
  conceptoId = await conceptoGeneral(cuenta.propietario);
  const tarjeta = await cuenta.propietario.post(RUTA_CUENTAS, datosDeTarjeta());
  expect(tarjeta.estado).toBe(201);
  tarjetaId = tarjeta.cuerpo.id;
});

describe('la cuenta tarjeta de crédito por API', () => {
  it('se registra con su límite, su corte y los últimos 4 dígitos', async () => {
    const { cuerpo } = await cuenta.propietario.get(`${RUTA_CUENTAS}/${tarjetaId}`);

    expect(cuerpo).toMatchObject({
      tipo: 'tarjeta_de_credito',
      ultimos4: '4242',
      limiteDeCredito: '500.00',
      diaDeCorte: 25,
      diasParaPagar: 20,
      saldo: '0.00',
    });
  });

  it('rechaza el número completo de la tarjeta, también escrito con espacios', async () => {
    const completo = await cuenta.propietario.post(RUTA_CUENTAS, datosDeTarjeta({ numero: '4111 1111 1111 1111' }));

    expect(completo.estado).toBe(400);
    expect(completo.cuerpo.error.codigo).toBe('numero_de_tarjeta_completo');
  });

  it('exige los últimos 4 dígitos', async () => {
    const sin = await cuenta.propietario.post(RUTA_CUENTAS, datosDeTarjeta({ ultimos4: null }));

    expect(sin.cuerpo.error.codigo).toBe('tarjeta_invalida');
  });

  it('la tarjeta principal debe ser del mismo emisor y otra tarjeta', async () => {
    const secundaria = await cuenta.propietario.post(RUTA_CUENTAS, datosDeTarjeta({ tarjetaPrincipalId: tarjetaId }));
    const deUnDeposito = await cuenta.propietario.post(
      RUTA_CUENTAS,
      datosDeTarjeta({ tarjetaPrincipalId: monetariaId }),
    );

    expect(secundaria.estado).toBe(201);
    expect(secundaria.cuerpo.tarjetaPrincipalId).toBe(tarjetaId);
    expect(deUnDeposito.cuerpo.error.codigo).toBe('tarjeta_invalida');
  });

  it('no tiene chequeras', async () => {
    const chequera = await cuenta.propietario.post(`${RUTA_CUENTAS}/${tarjetaId}/chequeras`, {
      serie: null,
      desde: 1,
      hasta: 10,
    });

    expect(chequera.cuerpo.error.codigo).toBe('tarjeta_sin_cheques');
  });

  it('una cuenta monetaria con movimientos no pasa a tarjeta y una tarjeta con movimientos no vuelve a monetaria', async () => {
    const { cuerpo: deposito } = await cuenta.propietario.get(`${RUTA_CUENTAS}/${monetariaId}`);
    const aTarjeta = await cuenta.propietario.put(`${RUTA_CUENTAS}/${monetariaId}`, {
      ...deposito,
      ...datosDeTarjeta({ nombre: deposito.nombre, numero: deposito.numero }),
    });
    await cuenta.propietario.post('/api/bancos/notas', cargo('10.00'));
    const { cuerpo: tarjeta } = await cuenta.propietario.get(`${RUTA_CUENTAS}/${tarjetaId}`);
    const aMonetaria = await cuenta.propietario.put(`${RUTA_CUENTAS}/${tarjetaId}`, {
      ...tarjeta,
      tipo: 'monetaria',
      ultimos4: null,
      limiteDeCredito: null,
      diaDeCorte: null,
      diasParaPagar: null,
    });

    expect(aTarjeta.cuerpo.error.codigo).toBe('tipo_de_cuenta_con_movimientos');
    expect(aMonetaria.cuerpo.error.codigo).toBe('tipo_de_cuenta_con_movimientos');
  });
});

describe('los movimientos de una tarjeta de crédito', () => {
  it('un cargo deja el saldo negativo, sin sobregiro, y el que pasa el límite avisa pero se registra', async () => {
    const tarjeta = await cuenta.propietario.post(RUTA_CUENTAS, datosDeTarjeta({ limiteDeCredito: '100.00' }));
    const dentro = await cuenta.propietario.post(
      '/api/bancos/notas',
      cargo('60.00', { cuentaBancariaId: tarjeta.cuerpo.id }),
    );
    const pasado = await cuenta.propietario.post(
      '/api/bancos/notas',
      cargo('60.00', { cuentaBancariaId: tarjeta.cuerpo.id }),
    );

    expect(dentro.estado).toBe(201);
    expect(dentro.cuerpo.avisos).toBeUndefined();
    expect(pasado.estado).toBe(201);
    expect(pasado.cuerpo.avisos[0].codigo).toBe('cargo_pasa_el_limite_de_la_tarjeta');
    expect(await saldoDe(cuenta.propietario, tarjeta.cuerpo.id)).toBe('-120.00');
  });

  it('pagar la tarjeta: la pata de la monetaria sale con el concepto propuesto y el saldo por pagar baja', async () => {
    const pago = await conceptoDeSistema(cuenta.propietario, 'pago_de_tarjeta_de_credito');
    const antes = await saldoDe(cuenta.propietario, tarjetaId);

    const registrada = await cuenta.propietario.post('/api/bancos/transferencias', {
      cuentaOrigenId: monetariaId,
      cuentaDestinoId: tarjetaId,
      fecha: '2026-02-12',
      monto: '10.00',
      referencia: null,
      observaciones: null,
    });

    expect(registrada.estado).toBe(201);
    expect(registrada.cuerpo.conceptoId).toBe(pago.id);
    expect(await saldoDe(cuenta.propietario, tarjetaId)).toBe((Number(antes) + 10).toFixed(2));
  });

  it('un adelanto de efectivo lleva el concepto de adelantos en las dos patas', async () => {
    const adelanto = await conceptoDeSistema(cuenta.propietario, 'adelanto_de_tarjeta_de_credito');

    const registrada = await cuenta.propietario.post('/api/bancos/transferencias', {
      cuentaOrigenId: tarjetaId,
      cuentaDestinoId: monetariaId,
      fecha: '2026-02-13',
      monto: '5.00',
      referencia: null,
      observaciones: null,
    });

    expect(registrada.estado).toBe(201);
    expect(registrada.cuerpo.conceptoId).toBe(adelanto.id);
  });

  it('elegir concepto entre dos cuentas de depósito o transferir entre tarjetas se rechaza', async () => {
    const otraMonetaria = await crearCuentaBancaria(cuenta.propietario, 'Otra monetaria de tarjetas');
    const conConcepto = await cuenta.propietario.post('/api/bancos/transferencias', {
      cuentaOrigenId: monetariaId,
      cuentaDestinoId: otraMonetaria,
      fecha: '2026-02-14',
      monto: '1.00',
      referencia: null,
      observaciones: null,
      conceptoId,
    });
    const otraTarjeta = await cuenta.propietario.post(RUTA_CUENTAS, datosDeTarjeta());
    const entreTarjetas = await cuenta.propietario.post('/api/bancos/transferencias', {
      cuentaOrigenId: tarjetaId,
      cuentaDestinoId: otraTarjeta.cuerpo.id,
      fecha: '2026-02-14',
      monto: '1.00',
      referencia: null,
      observaciones: null,
    });

    expect(conConcepto.cuerpo.error.codigo).toBe('concepto_de_transferencia_no_aplica');
    expect(entreTarjetas.cuerpo.error.codigo).toBe('transferencia_entre_tarjetas');
  });
});

describe('los reportes con tarjetas de crédito', () => {
  it('el flujo de efectivo deja fuera la tarjeta: solo cuenta el pago de la cuenta monetaria', async () => {
    const flujo = (await cuenta.propietario.get('/api/bancos/flujo-de-efectivo?desde=2026-02-01&hasta=2026-02-28'))
      .cuerpo;

    const operacion = flujo.actividades.find((a: { actividad: string }) => a.actividad === 'operacion');
    const lineas = operacion.lineas.map((l: { etiqueta: string }) => l.etiqueta);
    expect(lineas).toContain('Pagos de tarjetas de crédito');
    expect(lineas).not.toContain('General de prueba');
    expect(flujo.control.cuadra).toBe(true);
  });

  it('saldos por cuenta: la tarjeta va a su propio grupo y no es un sobregiro', async () => {
    const reporte = (await cuenta.propietario.get('/api/bancos/saldos-por-cuenta?fecha=2026-02-28')).cuerpo;

    expect(reporte.sobregiros.cantidadDeCuentas).toBe(0);
    expect(reporte.tarjetas.cantidadDeCuentas).toBeGreaterThan(0);
    const deLaTarjeta = reporte.cuentas.find((c: { cuentaBancariaId: string }) => c.cuentaBancariaId === tarjetaId);
    expect(deLaTarjeta).toMatchObject({ tipo: 'tarjeta_de_credito', limiteDeCredito: '500.00' });
  });

  it('los medios de pago de otros módulos no ofrecen tarjetas de crédito', async () => {
    const medios = await mediador.enviar(operador, 'bancos.medios_de_pago', { fecha: '2026-02-28' });

    const ids = medios.cuentas.map((c) => c.cuentaBancariaId);
    expect(ids).toContain(monetariaId);
    expect(ids).not.toContain(tarjetaId);
  });
});
