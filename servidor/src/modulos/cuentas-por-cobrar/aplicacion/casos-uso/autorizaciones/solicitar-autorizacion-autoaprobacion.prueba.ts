import { beforeEach, describe, expect, it } from 'vitest';
import {
  AutoanulacionNoPermitida,
  AutoaprobacionBloqueada,
  AutoaprobacionNoPermitida,
} from '../../../dominio/errores-de-autorizaciones.js';
import { CAJERO, ENCARGADO, EscenarioDeAutorizaciones } from '../../../pruebas/escenario-de-autorizaciones.js';

let e: EscenarioDeAutorizaciones;

beforeEach(async () => {
  e = await EscenarioDeAutorizaciones.armar();
});

describe('SolicitarAutorizacion: autoaprobación', () => {
  const comoCajero = { usuario: 'cajero', contrasena: 'clave-del-cajero' };

  it('con otra persona que puede autorizar, nadie anula lo suyo', async () => {
    await expect(e.pedir(comoCajero)).rejects.toBeInstanceOf(AutoanulacionNoPermitida);
    for (const quien of [CAJERO, ENCARGADO]) e.permisos.darPermisos(quien, ['cuentas-por-cobrar.ventas.descontar']);
    await expect(e.pedir({ ...comoCajero, accion: 'descuento' })).rejects.toBeInstanceOf(AutoaprobacionNoPermitida);
  });

  it('en un negocio de una sola persona se autoaprueba y queda marcada', async () => {
    e.autorizantes.activos = [CAJERO];

    const concedida = await e.pedir(comoCajero);

    expect(concedida).toMatchObject({ autorizadaPor: CAJERO, autoaprobada: true });
    expect(e.autorizaciones.emitidas[0]).toMatchObject({ autoaprobada: true });
  });

  it('otra persona con el permiso pero sin la caja no cuenta, salvo en la directa', async () => {
    const otraCaja = await e.nuevaCaja();
    e.accesos.dar(otraCaja, { usuarioId: CAJERO, usuario: 'cajero' });
    await expect(e.pedir({ ...comoCajero, cajaId: otraCaja })).resolves.toMatchObject({ autoaprobada: true });

    const directa = await e.nuevaCaja(true);
    await expect(e.pedir({ ...comoCajero, cajaId: directa })).rejects.toBeInstanceOf(AutoanulacionNoPermitida);
  });

  it('otra persona activa sin el permiso no impide autoaprobarse', async () => {
    e.permisos.darPermisos(ENCARGADO, ['cuentas-por-cobrar.ventas.crear']);

    await expect(e.pedir(comoCajero)).resolves.toMatchObject({ autoaprobada: true });
  });

  it('un usuario inactivo (fuera de la lista de activos) no cuenta como otra persona', async () => {
    e.autorizantes.activos = [CAJERO];

    await expect(e.pedir(comoCajero)).resolves.toMatchObject({ autoaprobada: true });
  });

  it('devolver un saldo directo nunca se autoaprueba (VU-P2)', async () => {
    e.autorizantes.activos = [CAJERO];
    e.permisos.darPermisos(CAJERO, ['cuentas-por-cobrar.devoluciones.crear']);

    await expect(
      e.pedir({ ...comoCajero, accion: 'devolver_saldo_directo', devolucion: {} as never }),
    ).rejects.toBeInstanceOf(AutoaprobacionNoPermitida);
  });

  it('si en los últimos 30 días otra persona dejó de poder autorizar, se bloquea (VU-P8)', async () => {
    e.autorizantes.activos = [CAJERO];
    e.autorizantes.bajas = [ENCARGADO];
    const directa = await e.nuevaCaja(true);

    await expect(e.pedir({ ...comoCajero, cajaId: directa })).rejects.toBeInstanceOf(AutoaprobacionBloqueada);
    expect(e.auditoria.entradas[0]).toMatchObject({ motivo: 'autoaprobacion_bloqueada' });
  });

  it('el rechazo no afirma que tenía el permiso si no se puede comprobar', async () => {
    e.autorizantes.activos = [CAJERO];
    e.autorizantes.bajas = [ENCARGADO];
    e.autorizantes.comprobada = false;

    await expect(e.pedir(comoCajero)).rejects.toThrow('no se puede comprobar si esa persona tenía este permiso');
  });

  it('en una caja con turno también cuentan las cajas; en la directa, no', async () => {
    e.autorizantes.activos = [CAJERO];
    const directa = await e.nuevaCaja(true);
    await e.pedir(comoCajero);
    await e.pedir({ ...comoCajero, cajaId: directa });

    expect(e.autorizantes.consultas.map((consulta) => consulta.verTodas)).toEqual([
      'cuentas-por-cobrar.cajas.ver-todas',
      null,
    ]);
  });

  it('lo que le pasó a quien pide no bloquea su propia autoaprobación', async () => {
    e.autorizantes.activos = [CAJERO];
    e.autorizantes.bajas = [CAJERO];

    await expect(e.pedir(comoCajero)).resolves.toMatchObject({ autoaprobada: true });
  });
});
