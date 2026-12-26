/** Prueba de integración contra PostgreSQL: emitir y gastar autorizaciones, y quién pudo autorizar. */
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { grupoConexiones } from '../../../core/base-datos/conexion.js';
import { enTransaccionSegura } from '../../../core/compartido/pruebas/en-transaccion-segura.js';
import type { NuevaAutorizacionDeCaja } from '../../aplicacion/puertos/puertos-de-autorizaciones.js';
import { AutorizacionesDeCajaDrizzle } from './autorizaciones-de-caja.drizzle.js';
import { ConsultasDeAutorizantesDrizzle } from './consultas-de-autorizantes.drizzle.js';
import { armarEscenario, comoPropietario, contextoDe, limpiarEscenario, type Escenario } from './escenario.soporte.js';

let e: Escenario;
const repositorio = new AutorizacionesDeCajaDrizzle();
const consultas = new ConsultasDeAutorizantesDrizzle();

beforeAll(async () => {
  e = await armarEscenario('autorizacionesprueba');
});

afterAll(async () => {
  await comoPropietario('delete from core.auditoria where cuenta_id = $1', [e.cuentaId]);
  await limpiarEscenario(e);
  await grupoConexiones.end();
});

const limpiarAuditoria = () => comoPropietario('delete from core.auditoria where cuenta_id = $1', [e.cuentaId]);
const comoA = <R>(trabajo: () => Promise<R>) =>
  enTransaccionSegura(contextoDe(e, e.usuarioA, ['cuentas-por-cobrar.cajas']), trabajo);
const PERMISO = 'cuentas-por-cobrar.ventas.anular';
const HASH = 'b'.repeat(64);

const nueva = (cambios: Partial<NuevaAutorizacionDeCaja> = {}): NuevaAutorizacionDeCaja => ({
  empresaId: e.empresaId,
  cajaId: e.cajaId,
  accion: 'anular_venta',
  hashDeOperacion: HASH,
  monto: '10.50',
  solicitadaPor: e.usuarioA,
  autorizadaPor: e.usuarioB,
  autoaprobada: false,
  ...cambios,
});

const consumo = (id: string, cambios: Record<string, unknown> = {}) => ({
  autorizacionId: id,
  accion: 'anular_venta' as const,
  cajaId: e.cajaId,
  solicitadaPor: e.usuarioA,
  hashDeOperacion: HASH,
  monto: '10.50' as string | null,
  ...cambios,
});

describe('emitir', () => {
  it('vence a los 2 minutos, medidos por la base de datos', async () => {
    const antes = Date.now();
    const emitida = await comoA(() => repositorio.emitir(nueva()));

    const segundos = (emitida.expiraEn.getTime() - antes) / 1000;
    expect(segundos).toBeGreaterThan(110);
    expect(segundos).toBeLessThan(130);
  });
});

describe('consumir', () => {
  it('se gasta una sola vez y devuelve quién autorizó', async () => {
    const { id } = await comoA(() => repositorio.emitir(nueva()));

    const primera = await comoA(() => repositorio.consumir(consumo(id)));
    const segunda = await comoA(() => repositorio.consumir(consumo(id)));

    expect(primera).toEqual({ autorizadaPor: e.usuarioB, autoaprobada: false });
    expect(segunda).toBeNull();
  });

  it.each([
    ['otra acción', { accion: 'gasto' }],
    ['otro hash', { hashDeOperacion: 'c'.repeat(64) }],
    ['otro monto', { monto: '10.51' }],
    ['sin monto', { monto: null }],
    ['otra persona que la pide', { solicitadaPor: randomUUID() }],
    ['otra caja', { cajaId: randomUUID() }],
  ])('no sirve para %s y sigue disponible para la operación buena', async (_caso, cambios) => {
    const { id } = await comoA(() => repositorio.emitir(nueva()));

    expect(await comoA(() => repositorio.consumir(consumo(id, cambios)))).toBeNull();
    expect(await comoA(() => repositorio.consumir(consumo(id)))).not.toBeNull();
  });

  it('una autorización sin monto solo sirve para una operación sin monto', async () => {
    const { id } = await comoA(() => repositorio.emitir(nueva({ monto: null })));

    expect(await comoA(() => repositorio.consumir(consumo(id)))).toBeNull();
    expect(await comoA(() => repositorio.consumir(consumo(id, { monto: null })))).not.toBeNull();
  });

  it('una vencida no se gasta', async () => {
    const { id } = await comoA(() => repositorio.emitir(nueva()));
    await comoPropietario(
      `update cuentas_por_cobrar.autorizaciones_de_caja set expira_en = now() - interval '1 second' where id = $1`,
      [id],
    );

    expect(await comoA(() => repositorio.consumir(consumo(id)))).toBeNull();
  });

  it('dos intentos a la vez: solo uno la gasta', async () => {
    const { id } = await comoA(() => repositorio.emitir(nueva()));

    const resultados = await Promise.all([1, 2, 3].map(() => comoA(() => repositorio.consumir(consumo(id)))));

    expect(resultados.filter((resultado) => resultado !== null)).toHaveLength(1);
  });
});

describe('consultas de autorizantes', () => {
  it('lista a los usuarios activos de la empresa y deja fuera a los inactivos', async () => {
    const antes = await comoA(() => consultas.usuariosActivosDeLaEmpresa());
    await comoPropietario('update core.usuarios set activo = false where id = $1', [e.usuarioB]);
    const despues = await comoA(() => consultas.usuariosActivosDeLaEmpresa());
    await comoPropietario('update core.usuarios set activo = true where id = $1', [e.usuarioB]);

    expect(antes.sort()).toEqual([e.usuarioA, e.usuarioB].sort());
    expect(despues).toEqual([e.usuarioA]);
  });

  it('quién perdió una caja: solo lo auditado como «quitar» dentro del plazo', async () => {
    await limpiarAuditoria();
    const quitado = randomUUID();
    const insertar = (accion: string, usuarioId: string, dias: number) =>
      comoPropietario(
        `insert into core.auditoria (cuenta_id, empresa_id, recurso, registro_id, accion, anterior, creado_en)
         values ($1, $2, 'cuentas-por-cobrar.accesos-a-cajas', $3, $4, $5, now() - make_interval(days => $6))`,
        [e.cuentaId, e.empresaId, e.cajaId, accion, JSON.stringify({ usuarioId }), dias],
      );
    await insertar('quitar', quitado, 5);
    await insertar('quitar', e.usuarioB, 40);
    await insertar('asignar', e.usuarioA, 1);

    const consulta = (dias: number) => ({ dias, permiso: PERMISO });
    const cajas = (dias: number) => comoA(() => consultas.perdidasDeAccesoEnLosUltimosDias(consulta(dias)));
    expect(await cajas(30)).toEqual([{ usuarioId: quitado, soloSiSigueConPermiso: true, quitadaEn: expect.any(Date) }]);
    expect((await cajas(60)).map((perdida) => perdida.usuarioId).sort()).toEqual([quitado, e.usuarioB].sort());
  });

  it('también cuenta inactivar, sacar de la empresa, quitar el rol o el permiso, aunque ya no tenga nada', async () => {
    const insertar = (recurso: string, registroId: string, anterior: object) =>
      comoPropietario(
        `insert into core.auditoria (cuenta_id, empresa_id, recurso, registro_id, accion, anterior)
         values ($1, $2, $3, $4, $5, $6)`,
        [
          e.cuentaId,
          e.empresaId,
          recurso,
          registroId,
          recurso === 'core.usuarios' ? 'inactivar' : 'quitar',
          JSON.stringify(anterior),
        ],
      );
    await limpiarAuditoria();
    const otra = randomUUID();
    await insertar('core.usuarios', e.usuarioB, {});
    await insertar('core.empresas-de-usuario', e.usuarioA, { empresaId: e.empresaId });
    await insertar('core.empresas-de-usuario', otra, { empresaId: randomUUID() });
    await insertar('core.roles-de-usuario', e.usuarioA, {});
    await insertar('core.permisos-de-usuario', e.usuarioB, { permiso: PERMISO });
    await insertar('core.permisos-de-usuario', e.usuarioB, { permiso: 'otro.permiso' });
    await insertar('core.permisos-de-rol', randomUUID(), { permiso: PERMISO });
    await insertar('core.permisos-de-rol', randomUUID(), { permiso: 'otro.permiso' });

    const perdidas = await comoA(() => consultas.perdidasDeAccesoEnLosUltimosDias({ dias: 30, permiso: PERMISO }));

    expect(perdidas.every((perdida) => !perdida.soloSiSigueConPermiso)).toBe(true);
    expect(perdidas.filter((perdida) => perdida.usuarioId === null)).toHaveLength(1);
    expect(
      perdidas
        .map((perdida) => perdida.usuarioId)
        .filter(Boolean)
        .sort(),
    ).toEqual([e.usuarioA, e.usuarioB].sort());
  });
});
