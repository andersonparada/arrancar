/**
 * AB-2: solicitar la aprobación (`POST /bancos/solicitudes`), notas de débito y transferencias que piden aprobación,
 * y qué permisos exige cada cosa.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { NIVELES_DE_PRUEBA, SIN_APROBACIONES, fijarAprobaciones } from './soporte/aprobaciones-de-bancos.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { EscenarioDeCheques } from './soporte/escenario-de-impresion-de-cheques.js';
import { crearCuentaBancaria } from './soporte/escenarios-de-bancos.js';
import { crearUsuarioConPermisos, darDeAltaCuenta } from './soporte/escenarios.js';
import { cuentaConChequera } from './soporte/ordenes-de-bancos.js';

const entorno = usarEntornoApi();
const RUTA = '/api/bancos/solicitudes';
let e: EscenarioDeCheques;
let destinoId: string;
let cargoDelBancoId: string;

beforeAll(async () => {
  e = await EscenarioDeCheques.preparar(entorno, 'abpide');
  destinoId = await crearCuentaBancaria(e.propietario, 'Destino de solicitudes');
  const cargo = await e.propietario.post('/api/bancos/conceptos', {
    nombre: 'Comisión sin aprobación',
    aplicaA: 'debito',
    actividadDeFlujo: 'operacion',
    grupoDeFlujo: null,
    esCargoBancario: true,
    pideDatosDeIntereses: false,
    admiteFactura: false,
    activo: true,
    pideAprobacion: false,
  });
  expect(cargo.estado, JSON.stringify(cargo.cuerpo)).toBe(201);
  cargoDelBancoId = cargo.cuerpo.id as string;
  await fijarAprobaciones(entorno, e.cuenta.empresaId, {
    ...SIN_APROBACIONES,
    cheques: true,
    notas_de_debito: true,
    transferencias: true,
    niveles: NIVELES_DE_PRUEBA,
  });
});

const comunes = { fecha: '2026-02-03', referencia: null, observaciones: null };
const cheque = (cambios: Record<string, unknown> = {}) => ({
  ...comunes,
  tipo: 'cheque',
  chequeraId: e.chequeraId,
  monto: '300.00',
  beneficiario: 'Juan Pérez',
  conceptoId: e.conceptoId,
  ...cambios,
});
const nota = (cambios: Record<string, unknown> = {}) => ({
  ...comunes,
  tipo: 'nota_de_debito',
  cuentaBancariaId: e.cuentaBancariaId,
  monto: '300.00',
  beneficiario: 'Banca electrónica',
  conceptoId: e.conceptoId,
  ...cambios,
});
const transferencia = (cambios: Record<string, unknown> = {}) => ({
  ...comunes,
  tipo: 'transferencia',
  cuentaOrigenId: e.cuentaBancariaId,
  cuentaDestinoId: destinoId,
  monto: '300.00',
  ...cambios,
});

describe('solicitar la aprobación', () => {
  it('un cheque queda «solicitada» con su número, el nivel congelado y sin crear movimiento', async () => {
    const respuesta = await e.propietario.post(RUTA, cheque({ monto: '1200.00' }));

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect(respuesta.cuerpo).toMatchObject({
      tipo: 'cheque',
      estado: 'solicitada',
      cuentaBancariaId: e.cuentaBancariaId,
      aprobacionesRequeridas: 2,
      acumuladoAlSolicitar: '1200.00',
      movimientoId: null,
    });
    const [fila] = await comoPropietario<{ total: string }>(
      `select count(*)::text as total from bancos.movimientos where beneficiario = 'Juan Pérez' and monto = 1200`,
      [],
    );
    expect(fila!.total).toBe('0');
  });

  it('una nota de débito y una transferencia también se solicitan, numeradas en orden', async () => {
    const deNota = await e.propietario.post(RUTA, nota());
    const deTransferencia = await e.propietario.post(RUTA, transferencia());

    expect(deNota.estado, JSON.stringify(deNota.cuerpo)).toBe(201);
    expect(deTransferencia.estado, JSON.stringify(deTransferencia.cuerpo)).toBe(201);
    expect(deTransferencia.cuerpo).toMatchObject({ cuentaDestinoId: destinoId, beneficiario: null, conceptoId: null });
    expect(deTransferencia.cuerpo.numero).toBe(deNota.cuerpo.numero + 1);
  });

  it('lo que se puede registrar directo se rechaza: se pide solo lo que la necesita', async () => {
    const respuesta = await e.propietario.post(RUTA, cheque({ monto: '100.00', beneficiario: 'Poco monto' }));

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('no_requiere_aprobacion');
  });

  it('valida lo mismo que registrar: una chequera de otra empresa es «no encontrada»', async () => {
    const ajena = await darDeAltaCuenta(entorno, {
      nombre: 'Ajena abpide',
      usuario: 'ajenaabpide',
      modulos: ['bancos'],
    });
    const { chequeraId } = await cuentaConChequera(ajena.propietario, 'Cuenta ajena');

    const respuesta = await e.propietario.post(RUTA, cheque({ chequeraId }));

    expect(respuesta.estado).toBe(404);
  });

  it('el destino de la transferencia debe ser otra cuenta', async () => {
    const respuesta = await e.propietario.post(RUTA, transferencia({ cuentaDestinoId: e.cuentaBancariaId }));

    expect(respuesta.estado).toBe(400);
    expect(respuesta.cuerpo.error.codigo).toBe('transferencia_a_la_misma_cuenta');
  });
});

describe('lo que cada permiso deja solicitar', () => {
  it('solo se puede solicitar lo que se puede registrar: el permiso es el de la acción', async () => {
    const soloNotas = await crearUsuarioConPermisos(entorno, e.cuenta, {
      nombres: 'Solo',
      apellidos: 'Notas abpide',
      permisos: ['bancos.notas.crear'],
    });

    expect((await soloNotas.post(RUTA, nota())).estado).toBe(201);
    expect((await soloNotas.post(RUTA, cheque())).estado).toBe(403);
    expect((await soloNotas.post(RUTA, transferencia())).estado).toBe(403);
  });
});

describe('notas de débito y transferencias que piden aprobación', () => {
  it('una nota de débito sobre el umbral responde 409; un cargo del banco, no', async () => {
    const cuerpo = {
      cuentaBancariaId: e.cuentaBancariaId,
      tipo: 'debito',
      fecha: '2026-02-03',
      monto: '300.00',
      beneficiario: 'Banca electrónica',
      conceptoId: e.conceptoId,
    };

    const pide = await e.propietario.post('/api/bancos/notas', cuerpo);
    const cargo = await e.propietario.post('/api/bancos/notas', { ...cuerpo, conceptoId: cargoDelBancoId });
    const credito = await e.propietario.post('/api/bancos/notas', { ...cuerpo, tipo: 'credito' });

    expect(pide.estado).toBe(409);
    expect(pide.cuerpo.error).toMatchObject({ codigo: 'requiere_aprobacion', detalles: { aprobadores: 1 } });
    expect(cargo.estado, JSON.stringify(cargo.cuerpo)).toBe(201);
    expect(credito.estado, JSON.stringify(credito.cuerpo)).toBe(201);
  });

  it('una transferencia sobre el umbral responde 409 y bajo el umbral se registra', async () => {
    const cuerpo = { cuentaOrigenId: e.cuentaBancariaId, cuentaDestinoId: destinoId, fecha: '2026-02-04' };

    const pide = await e.propietario.post('/api/bancos/transferencias', { ...cuerpo, monto: '250.00' });
    const bajo = await e.propietario.post('/api/bancos/transferencias', { ...cuerpo, monto: '249.99' });

    expect(pide.estado).toBe(409);
    expect(pide.cuerpo.error.codigo).toBe('requiere_aprobacion');
    expect(bajo.estado, JSON.stringify(bajo.cuerpo)).toBe(201);
  });
});
