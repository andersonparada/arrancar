/**
 * TC-3: la conciliación de una tarjeta por corte: período, orden de los cortes y saldo del emisor
 * (`docs/modulos/diseno-bancos-aprobaciones-tarjeta-y-cp-ap.md` §4.2).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { conceptoGeneral, crearCuentaBancaria } from './soporte/escenarios-de-bancos.js';
import {
  cargoEnTarjeta,
  crearTarjeta,
  iniciarConciliacionDelCorte,
  registrarCorte,
  terminarConciliacionDeTarjeta,
} from './soporte/escenarios-de-tarjetas.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let autoriza: ClienteApi;
let bancoId = '';
let monetariaId = '';
let conceptoId = '';

const conciliacion = (id: string) => `/api/bancos/conciliaciones/${id}`;

/** Elabora (propietario) y autoriza (otra persona) la conciliación ya marcada. */
async function terminarYAutorizar(conciliacionId: string) {
  const terminada = await terminarConciliacionDeTarjeta(cuenta.propietario, conciliacionId);
  expect(terminada.estado).toBe(200);
  return autoriza.post(`${conciliacion(conciliacionId)}/autorizar`, {});
}

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Conciliación de tarjeta',
    usuario: 'propietarioconctarjeta',
    modulos: ['bancos'],
  });
  monetariaId = await crearCuentaBancaria(cuenta.propietario, 'Monetaria de cortes');
  bancoId = (await cuenta.propietario.get(`/api/bancos/cuentas-bancarias/${monetariaId}`)).cuerpo.bancoId;
  conceptoId = await conceptoGeneral(cuenta.propietario);
  autoriza = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Autoriza',
    apellidos: 'Tarjeta',
    permisos: ['bancos.conciliaciones.ver', 'bancos.conciliaciones.autorizar'],
  });
});

describe('la conciliación de una tarjeta por corte', () => {
  it('el período termina en el corte: lo posterior no entra y el mes sigue abierto después del corte', async () => {
    const tarjetaId = await crearTarjeta(cuenta.propietario, bancoId);
    const dentro = await cargoEnTarjeta(cuenta.propietario, {
      cuentaBancariaId: tarjetaId,
      conceptoId,
      fecha: '2026-02-05',
      monto: '100.00',
    });
    const despues = await cargoEnTarjeta(cuenta.propietario, {
      cuentaBancariaId: tarjetaId,
      conceptoId,
      fecha: '2026-02-20',
      monto: '50.00',
    });
    const corte = await registrarCorte(cuenta.propietario, {
      cuentaBancariaId: tarjetaId,
      fechaDeCorte: '2026-02-14',
      saldoAlCorte: '100.00',
    });

    const iniciada = await iniciarConciliacionDelCorte(cuenta.propietario, tarjetaId, corte.cuerpo.id);

    expect(iniciada.estado).toBe(201);
    expect(iniciada.cuerpo).toMatchObject({ anio: 2026, mes: 2, hasta: '2026-02-14', saldoEstadoDeCuenta: '-100.00' });
    expect(iniciada.cuerpo.corte).toMatchObject({ fechaDeCorte: '2026-02-14', saldoAlCorte: '100.00' });
    expect(iniciada.cuerpo.candidatos.map((c: { id: string }) => c.id)).toEqual([dentro.cuerpo.id]);
    expect(iniciada.cuerpo.candidatos.map((c: { id: string }) => c.id)).not.toContain(despues.cuerpo.id);
    expect(iniciada.cuerpo.cuadratica.libros.saldoFinal).toBe('-100.00');
  });

  it('marcar, terminar y autorizar fija el período conciliado en la fecha de corte, no en el fin de mes', async () => {
    const tarjetaId = await crearTarjeta(cuenta.propietario, bancoId);
    const cargo = await cargoEnTarjeta(cuenta.propietario, {
      cuentaBancariaId: tarjetaId,
      conceptoId,
      fecha: '2026-02-05',
      monto: '100.00',
    });
    const corte = await registrarCorte(cuenta.propietario, {
      cuentaBancariaId: tarjetaId,
      fechaDeCorte: '2026-02-14',
      saldoAlCorte: '100.00',
    });
    const iniciada = await iniciarConciliacionDelCorte(cuenta.propietario, tarjetaId, corte.cuerpo.id);
    const marcada = await cuenta.propietario.put(`${conciliacion(iniciada.cuerpo.id)}/marcas`, {
      movimientoIds: [cargo.cuerpo.id],
    });

    const autorizada = await terminarYAutorizar(iniciada.cuerpo.id);
    const dentroDelPeriodo = await cargoEnTarjeta(cuenta.propietario, {
      cuentaBancariaId: tarjetaId,
      conceptoId,
      fecha: '2026-02-10',
      monto: '5.00',
    });
    const despuesDelCorte = await cargoEnTarjeta(cuenta.propietario, {
      cuentaBancariaId: tarjetaId,
      conceptoId,
      fecha: '2026-02-15',
      monto: '5.00',
    });

    expect(marcada.cuerpo.saldoQueDebeMostrarElEstadoDeCuenta).toBe('-100.00');
    expect(marcada.cuerpo.diferenciaConElEstadoDeCuenta).toBe('0.00');
    expect(autorizada.estado).toBe(200);
    expect(dentroDelPeriodo.cuerpo.error.codigo).toBe('mes_conciliado');
    expect(despuesDelCorte.estado).toBe(201);
  });

  it('un movimiento posterior al corte, dentro del mismo mes, se puede eliminar', async () => {
    const tarjetaId = await crearTarjeta(cuenta.propietario, bancoId);
    const cargo = await cargoEnTarjeta(cuenta.propietario, {
      cuentaBancariaId: tarjetaId,
      conceptoId,
      fecha: '2026-02-05',
      monto: '100.00',
    });
    const corte = await registrarCorte(cuenta.propietario, {
      cuentaBancariaId: tarjetaId,
      fechaDeCorte: '2026-02-14',
      saldoAlCorte: '100.00',
    });
    const iniciada = await iniciarConciliacionDelCorte(cuenta.propietario, tarjetaId, corte.cuerpo.id);
    await cuenta.propietario.put(`${conciliacion(iniciada.cuerpo.id)}/marcas`, { movimientoIds: [cargo.cuerpo.id] });
    await terminarYAutorizar(iniciada.cuerpo.id);
    const posterior = await cargoEnTarjeta(cuenta.propietario, {
      cuentaBancariaId: tarjetaId,
      conceptoId,
      fecha: '2026-02-20',
      monto: '50.00',
    });

    const leido = await cuenta.propietario.get(`/api/bancos/movimientos/${posterior.cuerpo.id}`);

    expect(leido.cuerpo).toMatchObject({ puedeEliminar: true });
  });

  it('el siguiente corte arranca del saldo del anterior y no se salta ningún corte', async () => {
    const tarjetaId = await crearTarjeta(cuenta.propietario, bancoId);
    const primero = await cargoEnTarjeta(cuenta.propietario, {
      cuentaBancariaId: tarjetaId,
      conceptoId,
      fecha: '2026-02-05',
      monto: '100.00',
    });
    const segundo = await cargoEnTarjeta(cuenta.propietario, {
      cuentaBancariaId: tarjetaId,
      conceptoId,
      fecha: '2026-02-20',
      monto: '50.00',
    });
    const febrero = await registrarCorte(cuenta.propietario, {
      cuentaBancariaId: tarjetaId,
      fechaDeCorte: '2026-02-14',
      saldoAlCorte: '100.00',
    });
    const marzo = await registrarCorte(cuenta.propietario, {
      cuentaBancariaId: tarjetaId,
      fechaDeCorte: '2026-03-14',
      saldoAlCorte: '150.00',
    });
    const abril = await registrarCorte(cuenta.propietario, {
      cuentaBancariaId: tarjetaId,
      fechaDeCorte: '2026-04-14',
      saldoAlCorte: '150.00',
    });
    const saltado = await iniciarConciliacionDelCorte(cuenta.propietario, tarjetaId, marzo.cuerpo.id);
    const deFebrero = await iniciarConciliacionDelCorte(cuenta.propietario, tarjetaId, febrero.cuerpo.id);
    await cuenta.propietario.put(`${conciliacion(deFebrero.cuerpo.id)}/marcas`, { movimientoIds: [primero.cuerpo.id] });
    const abierta = await iniciarConciliacionDelCorte(cuenta.propietario, tarjetaId, marzo.cuerpo.id);
    await terminarYAutorizar(deFebrero.cuerpo.id);

    const fueraDeOrden = await iniciarConciliacionDelCorte(cuenta.propietario, tarjetaId, abril.cuerpo.id);
    const deMarzo = await iniciarConciliacionDelCorte(cuenta.propietario, tarjetaId, marzo.cuerpo.id);
    const marcada = await cuenta.propietario.put(`${conciliacion(deMarzo.cuerpo.id)}/marcas`, {
      movimientoIds: [segundo.cuerpo.id],
    });
    const lista = await cuenta.propietario.get(`/api/bancos/cuentas-bancarias/${tarjetaId}/conciliaciones`);

    expect(saltado.cuerpo.error.codigo).toBe('corte_fuera_de_orden');
    expect(abierta.cuerpo.error.codigo).toBe('hay_una_conciliacion_abierta');
    expect(fueraDeOrden.cuerpo.error.codigo).toBe('corte_fuera_de_orden');
    expect(deMarzo.estado).toBe(201);
    expect(deMarzo.cuerpo.cuadratica.libros).toMatchObject({ saldoInicial: '-100.00', saldoFinal: '-150.00' });
    expect(deMarzo.cuerpo.cuadratica.banco.saldoInicial).toBe('-100.00');
    expect(marcada.cuerpo.saldoQueDebeMostrarElEstadoDeCuenta).toBe('-150.00');
    expect(marcada.cuerpo.diferenciaConElEstadoDeCuenta).toBe('0.00');
    expect(lista.cuerpo.periodoSiguiente).toBeNull();
    expect(lista.cuerpo.corteSiguiente.id).toBe(abril.cuerpo.id);
  });

  it('un corte con conciliación no se elimina ni cambia de fecha o saldo; sí se corrigen sus pagos', async () => {
    const tarjetaId = await crearTarjeta(cuenta.propietario, bancoId);
    const corte = await registrarCorte(cuenta.propietario, {
      cuentaBancariaId: tarjetaId,
      fechaDeCorte: '2026-02-14',
      saldoAlCorte: '0.00',
    });
    await iniciarConciliacionDelCorte(cuenta.propietario, tarjetaId, corte.cuerpo.id);
    const datos = { fechaLimiteDePago: '2026-03-06', pagoMinimo: null, pagoDeContado: null, observaciones: null };

    const eliminado = await cuenta.propietario.post(`/api/bancos/cortes-de-tarjeta/${corte.cuerpo.id}/eliminar`, {
      motivo: 'Prueba',
    });
    const otroSaldo = await cuenta.propietario.put(`/api/bancos/cortes-de-tarjeta/${corte.cuerpo.id}`, {
      ...datos,
      fechaDeCorte: '2026-02-14',
      saldoAlCorte: '10.00',
    });
    const otroPlazo = await cuenta.propietario.put(`/api/bancos/cortes-de-tarjeta/${corte.cuerpo.id}`, {
      ...datos,
      fechaLimiteDePago: '2026-03-10',
      fechaDeCorte: '2026-02-14',
      saldoAlCorte: '0.00',
    });

    expect(eliminado.cuerpo.error.codigo).toBe('corte_con_conciliacion');
    expect(otroSaldo.cuerpo.error.codigo).toBe('corte_con_conciliacion');
    expect(otroPlazo.estado).toBe(200);
  });

  it('una tarjeta exige el corte y un corte futuro no se concilia; las demás cuentas siguen por mes', async () => {
    const tarjetaId = await crearTarjeta(cuenta.propietario, bancoId);
    const futuro = await registrarCorte(cuenta.propietario, {
      cuentaBancariaId: tarjetaId,
      fechaDeCorte: '2099-01-14',
      saldoAlCorte: '0.00',
    });

    const sinCorte = await cuenta.propietario.post('/api/bancos/conciliaciones', {
      cuentaBancariaId: tarjetaId,
      anio: 2026,
      mes: 2,
    });
    const delFuturo = await iniciarConciliacionDelCorte(cuenta.propietario, tarjetaId, futuro.cuerpo.id);
    const sinMes = await cuenta.propietario.post('/api/bancos/conciliaciones', { cuentaBancariaId: monetariaId });

    expect(sinCorte.cuerpo.error.codigo).toBe('corte_obligatorio');
    expect(delFuturo.cuerpo.error.codigo).toBe('corte_no_ha_llegado');
    expect(sinMes.cuerpo.error.codigo).toBe('periodo_invalido');
  });
});
