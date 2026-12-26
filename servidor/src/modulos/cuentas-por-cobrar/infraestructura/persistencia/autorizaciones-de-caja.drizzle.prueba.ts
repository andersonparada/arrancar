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

  const perdidas = (cambios: { dias?: number; verTodas?: string | null } = {}) =>
    comoA(() => consultas.perdidasDeAccesoEnLosUltimosDias({ dias: 30, permiso: PERMISO, verTodas: null, ...cambios }));

  interface Entrada {
    recurso: string;
    accion: string;
    registroId: string;
    anterior?: object;
    dias?: number;
    empresaId?: string | null;
    cuentaId?: string;
  }

  const auditar = ({ recurso, accion, registroId, anterior = {}, dias = 0, ...donde }: Entrada) =>
    comoPropietario(
      `insert into core.auditoria (cuenta_id, empresa_id, recurso, registro_id, accion, anterior, creado_en)
       values ($1, $2, $3, $4, $5, $6, now() - make_interval(days => $7))`,
      [
        donde.cuentaId ?? e.cuentaId,
        donde.empresaId === undefined ? e.empresaId : donde.empresaId,
        recurso,
        registroId,
        accion,
        JSON.stringify(anterior),
        dias,
      ],
    );

  /** Deja al usuario B con el permiso de la acción, o sin él, y la auditoría vacía. */
  async function conPermisoB(lotiene: boolean): Promise<void> {
    await limpiarAuditoria();
    await comoPropietario('delete from core.usuario_permisos where usuario_id = $1', [e.usuarioB]);
    if (!lotiene) return;
    await comoPropietario('insert into core.usuario_permisos (cuenta_id, usuario_id, permiso) values ($1, $2, $3)', [
      e.cuentaId,
      e.usuarioB,
      PERMISO,
    ]);
  }

  const inactivacion = () => ({ recurso: 'core.usuarios', accion: 'inactivar', registroId: e.usuarioB });
  const deB = [expect.objectContaining({ quitadaEn: expect.any(Date), comprobada: true })];

  async function conBInactivo<R>(trabajo: () => Promise<R>): Promise<R> {
    await comoPropietario('update core.usuarios set activo = false where id = $1', [e.usuarioB]);
    try {
      return await trabajo();
    } finally {
      await comoPropietario('update core.usuarios set activo = true where id = $1', [e.usuarioB]);
    }
  }

  it('inactivar a quien no tenía el permiso no cuenta; con el permiso, sí, dentro del plazo', async () => {
    await conBInactivo(async () => {
      await conPermisoB(false);
      await auditar({ ...inactivacion(), dias: 5 });
      expect(await perdidas()).toEqual([]);

      await conPermisoB(true);
      await auditar({ ...inactivacion(), dias: 40 });
      expect(await perdidas()).toEqual([]);
      expect(await perdidas({ dias: 60 })).toEqual(deB);
    });
  });

  it('cuenta un cambio hecho desde otra empresa de la cuenta', async () => {
    await conPermisoB(false);
    await auditar({
      recurso: 'core.permisos-de-usuario',
      accion: 'quitar',
      registroId: e.usuarioB,
      anterior: { permiso: PERMISO },
      empresaId: e.otraEmpresaId,
    });

    expect(await perdidas()).toEqual(deB);
  });

  it('salir de otra empresa no cuenta; salir de esta, sí', async () => {
    await conPermisoB(true);
    const salida = { recurso: 'core.empresas-de-usuario', accion: 'quitar', registroId: e.usuarioB };
    await auditar({ ...salida, anterior: { empresaId: e.otraEmpresaId } });
    expect(await perdidas()).toEqual([]);

    await comoPropietario('delete from core.empresa_usuarios where empresa_id = $1 and usuario_id = $2', [
      e.empresaId,
      e.usuarioB,
    ]);
    await auditar({ ...salida, anterior: { empresaId: e.empresaId } });
    const afuera = await perdidas();
    await comoPropietario('insert into core.empresa_usuarios (empresa_id, usuario_id) values ($1, $2)', [
      e.empresaId,
      e.usuarioB,
    ]);

    expect(afuera).toEqual(deB);
  });

  it('lo auditado en otra cuenta no se ve', async () => {
    await conPermisoB(false);
    const [otra] = await comoPropietario<{ id: string }>(
      `insert into core.cuentas (nombre) values ('Otra cuenta') returning id`,
    );
    const quitado = { recurso: 'core.permisos-de-usuario', accion: 'quitar', registroId: e.usuarioB };
    await auditar({ ...quitado, anterior: { permiso: PERMISO }, cuentaId: otra!.id, empresaId: null });
    const vistas = await perdidas();
    await comoPropietario('delete from core.auditoria where cuenta_id = $1', [otra!.id]);
    await comoPropietario('delete from core.cuentas where id = $1', [otra!.id]);

    expect(vistas).toEqual([]);
  });

  it('perder una caja cuenta en una caja con turno a quien podía autorizar', async () => {
    await conPermisoB(true);
    await auditar({
      recurso: 'cuentas-por-cobrar.accesos-a-cajas',
      accion: 'quitar',
      registroId: e.cajaId,
      anterior: { usuarioId: e.usuarioB },
    });

    expect(await perdidas()).toEqual([]);
    expect(await perdidas({ verTodas: 'cuentas-por-cobrar.cajas.ver-todas' })).toEqual(deB);
  });
});
