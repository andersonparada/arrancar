/**
 * TC-3: los cortes de una tarjeta, el estado de cuenta del emisor
 * (`docs/modulos/diseno-bancos-aprobaciones-tarjeta-y-cp-ap.md` §4.2).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { crearCuentaBancaria } from './soporte/escenarios-de-bancos.js';
import { crearTarjeta, registrarCorte } from './soporte/escenarios-de-tarjetas.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let bancoId = '';
let monetariaId = '';

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Cortes de tarjeta',
    usuario: 'propietariocortes',
    modulos: ['bancos'],
  });
  monetariaId = await crearCuentaBancaria(cuenta.propietario, 'Monetaria de cortes');
  bancoId = (await cuenta.propietario.get(`/api/bancos/cuentas-bancarias/${monetariaId}`)).cuerpo.bancoId;
});

describe('los cortes de una tarjeta', () => {
  it('se registran, se corrigen, se listan y un corte en sábado es válido', async () => {
    const tarjetaId = await crearTarjeta(cuenta.propietario, bancoId);

    const registrado = await registrarCorte(cuenta.propietario, {
      cuentaBancariaId: tarjetaId,
      fechaDeCorte: '2026-02-14',
      saldoAlCorte: '1500.00',
    });
    const corregido = await cuenta.propietario.put(`/api/bancos/cortes-de-tarjeta/${registrado.cuerpo.id}`, {
      fechaDeCorte: '2026-02-14',
      fechaLimiteDePago: '2026-03-06',
      saldoAlCorte: '1500.00',
      pagoMinimo: '150.00',
      pagoDeContado: '1500.00',
      observaciones: 'Estado de febrero',
    });
    const lista = await cuenta.propietario.get(`/api/bancos/cuentas-bancarias/${tarjetaId}/cortes`);

    expect(registrado.estado).toBe(201);
    expect(registrado.cuerpo).toMatchObject({ fechaDeCorte: '2026-02-14', conciliacionId: null });
    expect(corregido.cuerpo).toMatchObject({ pagoMinimo: '150.00', observaciones: 'Estado de febrero' });
    expect(lista.cuerpo).toHaveLength(1);
  });

  it('corregir un corte deja en la auditoría cómo estaba', async () => {
    const tarjetaId = await crearTarjeta(cuenta.propietario, bancoId);
    const corte = await registrarCorte(cuenta.propietario, {
      cuentaBancariaId: tarjetaId,
      fechaDeCorte: '2026-06-14',
      saldoAlCorte: '1500.00',
    });

    const corregido = await cuenta.propietario.put(`/api/bancos/cortes-de-tarjeta/${corte.cuerpo.id}`, {
      fechaDeCorte: '2026-06-15',
      fechaLimiteDePago: '2026-07-06',
      saldoAlCorte: '15000.00',
    });
    const [auditoria] = await comoPropietario<{ accion: string; anterior: { saldoAlCorte: string } }>(
      `select accion, anterior from core.auditoria where recurso = 'bancos.cortes-de-tarjeta' and registro_id = $1`,
      [corte.cuerpo.id],
    );

    expect(corregido.estado).toBe(200);
    expect(auditoria?.accion).toBe('corregir');
    expect(auditoria?.anterior.saldoAlCorte).toBe('1500.00');
  });

  it('rechaza dos cortes en un mes, una fecha límite anterior y una cuenta que no es tarjeta', async () => {
    const tarjetaId = await crearTarjeta(cuenta.propietario, bancoId);
    await registrarCorte(cuenta.propietario, {
      cuentaBancariaId: tarjetaId,
      fechaDeCorte: '2026-03-10',
      saldoAlCorte: '10.00',
    });

    const repetido = await registrarCorte(cuenta.propietario, {
      cuentaBancariaId: tarjetaId,
      fechaDeCorte: '2026-03-25',
      saldoAlCorte: '20.00',
    });
    const limite = await registrarCorte(cuenta.propietario, {
      cuentaBancariaId: tarjetaId,
      fechaDeCorte: '2026-04-10',
      fechaLimiteDePago: '2026-04-01',
      saldoAlCorte: '20.00',
    });
    const deposito = await registrarCorte(cuenta.propietario, {
      cuentaBancariaId: monetariaId,
      fechaDeCorte: '2026-04-10',
      saldoAlCorte: '20.00',
    });

    expect(repetido.cuerpo.error.codigo).toBe('corte_repetido_en_el_mes');
    expect(limite.cuerpo.error.codigo).toBe('corte_invalido');
    expect(deposito.cuerpo.error.codigo).toBe('cuenta_no_es_tarjeta');
  });

  it('se elimina con motivo y deja la auditoría', async () => {
    const tarjetaId = await crearTarjeta(cuenta.propietario, bancoId);
    const corte = await registrarCorte(cuenta.propietario, {
      cuentaBancariaId: tarjetaId,
      fechaDeCorte: '2026-05-10',
      saldoAlCorte: '99.00',
    });

    const sinMotivo = await cuenta.propietario.post(`/api/bancos/cortes-de-tarjeta/${corte.cuerpo.id}/eliminar`, {});
    const eliminado = await cuenta.propietario.post(`/api/bancos/cortes-de-tarjeta/${corte.cuerpo.id}/eliminar`, {
      motivo: 'Transcrito en la tarjeta equivocada',
    });
    const otraVez = await cuenta.propietario.get(`/api/bancos/cortes-de-tarjeta/${corte.cuerpo.id}`);
    const [auditoria] = await comoPropietario<{ motivo: string; anterior: { saldoAlCorte: string } }>(
      `select motivo, anterior from core.auditoria where recurso = 'bancos.cortes-de-tarjeta' and registro_id = $1`,
      [corte.cuerpo.id],
    );

    expect(sinMotivo.estado).toBe(400);
    expect(eliminado.estado).toBe(204);
    expect(otraVez.estado).toBe(404);
    expect(auditoria?.motivo).toBe('Transcrito en la tarjeta equivocada');
    expect(auditoria?.anterior.saldoAlCorte).toBe('99.00');
  });

  it('sin el permiso de conciliar no se registra', async () => {
    const soloVer = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Solo',
      apellidos: 'Cortes',
      permisos: ['bancos.conciliaciones.ver'],
    });
    const tarjetaId = await crearTarjeta(cuenta.propietario, bancoId);

    const respuesta = await registrarCorte(soloVer, {
      cuentaBancariaId: tarjetaId,
      fechaDeCorte: '2026-06-10',
      saldoAlCorte: '1.00',
    });

    expect(respuesta.estado).toBe(403);
  });
});
