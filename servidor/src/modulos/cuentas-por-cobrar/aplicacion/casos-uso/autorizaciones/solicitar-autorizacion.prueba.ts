import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { CredencialIncorrecta, DemasiadosIntentosDeCredencial } from '../../../../core/identidad/dominio/errores.js';
import {
  AutoaprobacionNoPermitida,
  AutorizadorSinAccesoALaCaja,
  AutorizadorSinPermiso,
  OperacionDeAutorizacionIncompleta,
} from '../../../dominio/errores-de-autorizaciones.js';
import {
  ANULAR,
  CAJERO,
  ENCARGADO,
  HASH,
  EscenarioDeAutorizaciones,
  operador,
} from '../../../pruebas/escenario-de-autorizaciones.js';
import { hashDeAceptacionDeTurno } from '../../apoyo/turnos/dependencias-de-turnos.js';

let e: EscenarioDeAutorizaciones;

beforeEach(async () => {
  e = await EscenarioDeAutorizaciones.armar();
});

describe('SolicitarAutorizacion: otra persona autoriza', () => {
  it('no autoriza quien todavía usa la contraseña que le pusieron (§24.10-Z.2)', async () => {
    e.autorizantes.conContrasenaPuesta = [ENCARGADO];

    await expect(e.pedir()).rejects.toMatchObject({ codigo: 'autorizador_con_contrasena_puesta' });
    expect(e.autorizaciones.emitidas).toEqual([]);
  });

  it('guarda una autorización de un solo uso ligada a la acción, la operación y el monto, y la audita', async () => {
    const concedida = await e.pedir();

    expect(concedida).toMatchObject({ autorizadaPor: ENCARGADO, autoaprobada: false });
    expect(e.autorizaciones.emitidas).toEqual([
      expect.objectContaining({
        id: concedida.autorizacionId,
        empresaId: operador.empresaId,
        cajaId: e.cajaId,
        accion: 'anular_venta',
        hashDeOperacion: HASH,
        monto: '125.50',
        solicitadaPor: CAJERO,
        autorizadaPor: ENCARGADO,
        autoaprobada: false,
      }),
    ]);
    expect(e.auditoria.entradas).toEqual([
      expect.objectContaining({ recurso: 'cuentas-por-cobrar.autorizaciones', accion: 'autorizar' }),
    ]);
    expect(JSON.stringify(e.auditoria.entradas)).not.toContain('clave-del-encargado');
  });

  it('el límite de intentos se cuenta por la caja', async () => {
    await e.pedir();

    expect(e.verificador.llamadas).toEqual([expect.objectContaining({ claveDeLimite: e.cajaId })]);
  });

  it('una caja que el operador no ve responde no encontrada sin tocar la credencial', async () => {
    await expect(e.pedir({ cajaId: randomUUID() })).rejects.toBeInstanceOf(RecursoNoEncontrado);

    expect(e.verificador.llamadas).toEqual([]);
  });

  it('una credencial incorrecta no guarda nada y deja rastro del intento sin la contraseña', async () => {
    await expect(e.pedir({ contrasena: 'mala' })).rejects.toBeInstanceOf(CredencialIncorrecta);

    expect(e.autorizaciones.emitidas).toEqual([]);
    expect(e.auditoria.entradas).toEqual([
      expect.objectContaining({
        accion: 'autorizar',
        registroId: e.cajaId,
        motivo: 'credencial_incorrecta',
        anterior: expect.objectContaining({ resultado: 'rechazada', usuarioEscrito: 'encargado' }),
      }),
    ]);
    expect(JSON.stringify(e.auditoria.entradas)).not.toContain('mala');
  });

  it('con los intentos agotados responde 429 y no llena la auditoría', async () => {
    e.verificador.verificar = async () => {
      throw new DemasiadosIntentosDeCredencial(60);
    };

    await expect(e.pedir()).rejects.toBeInstanceOf(DemasiadosIntentosDeCredencial);

    expect(e.auditoria.entradas).toEqual([]);
  });

  it('quien autoriza debe tener el permiso de la acción', async () => {
    e.permisos.darPermisos(ENCARGADO, ['cuentas-por-cobrar.ventas.crear']);

    await expect(e.pedir()).rejects.toBeInstanceOf(AutorizadorSinPermiso);

    expect(e.auditoria.entradas[0]).toMatchObject({ motivo: 'autorizador_sin_permiso' });
  });

  it('quien autoriza debe usar la caja, salvo en la directa', async () => {
    const otraCaja = await e.nuevaCaja();
    e.accesos.dar(otraCaja, { usuarioId: CAJERO, usuario: 'cajero' });
    await expect(e.pedir({ cajaId: otraCaja })).rejects.toBeInstanceOf(AutorizadorSinAccesoALaCaja);

    const directa = await e.nuevaCaja(true);
    await expect(e.pedir({ cajaId: directa })).resolves.toMatchObject({ autorizadaPor: ENCARGADO });
  });

  it('quien ve todas las e.cajas puede autorizar en cualquiera', async () => {
    const otraCaja = await e.nuevaCaja();
    e.permisos.asignaciones.set(ENCARGADO, {
      roles: [{ rolId: 'r', nombre: 'Gerencia', accesoTotal: true, permisos: [] }],
      directos: [],
    });

    await expect(e.pedir({ cajaId: otraCaja })).resolves.toMatchObject({ autorizadaPor: ENCARGADO });
  });

  it('quien no trabaja en la empresa responde como una contraseña mala, aunque la credencial sea buena', async () => {
    const forastero = randomUUID();
    e.entrar('forastero', forastero);
    e.permisos.darPermisos(forastero, [ANULAR]);

    await expect(e.pedir({ usuario: 'forastero', contrasena: 'clave-del-forastero' })).rejects.toBeInstanceOf(
      CredencialIncorrecta,
    );
  });

  it('retrofechar a un año cerrado lo autoriza quien tiene ventas.retrofechar (SEG-NC3)', async () => {
    const accion = 'retrofechar_a_anio_cerrado' as const;
    await expect(e.pedir({ accion })).rejects.toBeInstanceOf(AutorizadorSinPermiso);

    e.permisos.darPermisos(ENCARGADO, ['cuentas-por-cobrar.ventas.retrofechar']);

    await expect(e.pedir({ accion })).resolves.toMatchObject({ autoaprobada: false });
    expect(e.autorizaciones.emitidas[0]).toMatchObject({ accion });
  });

  it('sin hash de operación no se autoriza', async () => {
    await expect(e.pedir({ hashDeOperacion: null })).rejects.toBeInstanceOf(OperacionDeAutorizacionIncompleta);

    expect(e.autorizaciones.emitidas).toEqual([]);
  });
});

describe('SolicitarAutorizacion: aceptar un turno', () => {
  it('el servidor calcula el hash con la caja, quien acepta y el fondo, el mismo de AbrirTurno', async () => {
    const solicitud = { accion: 'aceptar_turno' as const, hashDeOperacion: null, fondoInicial: '100.00', monto: null };

    await e.pedir(solicitud);

    const esperado = hashDeAceptacionDeTurno({ cajaId: e.cajaId, responsableId: ENCARGADO, fondoInicial: '100.00' });
    expect(e.autorizaciones.emitidas[0]).toMatchObject({ accion: 'aceptar_turno', hashDeOperacion: esperado });
  });

  it('no pide permiso, pero sí usar la caja; sin el fondo no se autoriza', async () => {
    e.permisos.asignaciones.delete(ENCARGADO);
    const solicitud = { accion: 'aceptar_turno' as const, hashDeOperacion: null, monto: null };

    await expect(e.pedir({ ...solicitud, fondoInicial: null })).rejects.toBeInstanceOf(
      OperacionDeAutorizacionIncompleta,
    );
    await expect(e.pedir({ ...solicitud, fondoInicial: '50' })).resolves.toMatchObject({ autoaprobada: false });
  });

  it('nadie acepta su propio turno por esta vía', async () => {
    await expect(
      e.pedir({ accion: 'aceptar_turno', usuario: 'cajero', contrasena: 'clave-del-cajero', fondoInicial: '50' }),
    ).rejects.toBeInstanceOf(AutoaprobacionNoPermitida);
  });
});
