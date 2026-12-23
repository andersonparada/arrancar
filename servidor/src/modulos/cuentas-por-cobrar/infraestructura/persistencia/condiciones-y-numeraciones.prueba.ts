/**
 * Prueba de integración contra PostgreSQL: las condiciones de crédito por empresa (VU-P9), las de la persona por
 * cuenta, las retenciones de una venta con la seguridad por caja y las dos funciones de lectura de las numeraciones
 * (`numeracion_en_uso` y `continuidad_de_numeracion`), que ven más allá de la RLS de quien pregunta.
 */
import { randomUUID } from 'node:crypto';
import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { grupoConexiones } from '../../../core/base-datos/conexion.js';
import { enTransaccionSegura } from '../../../core/compartido/pruebas/en-transaccion-segura.js';
import { cobroDeCartera, insertarCobro } from './cartera.soporte.js';
import { condicionesDeCliente } from './condiciones-de-cliente.tablas.js';
import { condicionesDeCredito } from './condiciones-de-credito.tablas.js';
import {
  armarEscenario,
  comoPropietario,
  contextoDe,
  errorDePostgres,
  insertarRetencionRecibida,
  insertarVenta,
  limpiarEscenario,
  ventaDeControl,
  type Escenario,
} from './escenario.soporte.js';
import { retencionesDeVenta } from './retenciones-de-venta.tablas.js';
import { ventas } from './ventas.tablas.js';

let e: Escenario;

beforeAll(async () => {
  e = await armarEscenario('condicionesynumeraciones');
});

afterAll(async () => {
  await limpiarEscenario(e);
  await grupoConexiones.end();
});

const constraintDe = async (operacion: Promise<unknown>) => (await errorDePostgres(operacion))?.constraint;
const deLaOtraEmpresa = () => ({ ...contextoDe(e, e.usuarioA), empresaId: e.otraEmpresaId });
const credito = (cambios: Partial<typeof condicionesDeCredito.$inferInsert> = {}) => ({
  empresaId: e.empresaId,
  clienteId: e.clienteId,
  diasDeCredito: 30,
  limiteDeCredito: '5000.00',
  ...cambios,
});

describe('las condiciones de crédito (por empresa, VU-P9)', () => {
  it('cada empresa de la cuenta tiene su propio límite para el mismo cliente', async () => {
    await enTransaccionSegura(contextoDe(e, e.usuarioA), (tx) => tx.insert(condicionesDeCredito).values(credito()));
    await enTransaccionSegura(deLaOtraEmpresa(), (tx) =>
      tx.insert(condicionesDeCredito).values(credito({ empresaId: e.otraEmpresaId, limiteDeCredito: '900.00' })),
    );
    const limiteVisto = (contexto: ReturnType<typeof contextoDe>) =>
      enTransaccionSegura(contexto, (tx) =>
        tx.select({ limite: condicionesDeCredito.limiteDeCredito }).from(condicionesDeCredito),
      );

    expect(await limiteVisto(contextoDe(e, e.usuarioA))).toEqual([{ limite: '5000.00' }]);
    expect(await limiteVisto(deLaOtraEmpresa())).toEqual([{ limite: '900.00' }]);
  });

  it('un cliente no se repite en la empresa y la fila de otra empresa no se escribe', async () => {
    const repetido = enTransaccionSegura(contextoDe(e, e.usuarioA), (tx) =>
      tx.insert(condicionesDeCredito).values(credito()),
    );
    const ajena = enTransaccionSegura(contextoDe(e, e.usuarioA), (tx) =>
      tx.insert(condicionesDeCredito).values(credito({ empresaId: e.otraEmpresaId, clienteId: e.otroClienteId })),
    );

    expect(await constraintDe(repetido)).toBe('condiciones_de_credito_pk');
    await expect(ajena).rejects.toThrow();
  });

  it.each([
    ['con un límite de cero', { limiteDeCredito: '0' }, 'condiciones_de_credito_limite_positivo'],
    ['con más de 365 días', { diasDeCredito: 366 }, 'condiciones_de_credito_dias_rango'],
    ['de un cliente que no existe', { clienteId: randomUUID() }, 'condiciones_de_credito_cliente_fk'],
  ] as const)('rechaza unas condiciones %s', async (_caso, cambios, restriccion) => {
    const guardar = enTransaccionSegura(contextoDe(e, e.usuarioA), (tx) =>
      tx.insert(condicionesDeCredito).values(credito({ clienteId: e.otroClienteId, ...cambios })),
    );

    expect(await constraintDe(guardar)).toBe(restriccion);
  });

  it('solo cambian los días y el límite, y nunca se borra una fila', async () => {
    const cambiar = (valores: Partial<typeof condicionesDeCredito.$inferInsert>) =>
      enTransaccionSegura(contextoDe(e, e.usuarioA), (tx) =>
        tx.update(condicionesDeCredito).set(valores).where(eq(condicionesDeCredito.clienteId, e.clienteId)),
      );
    const borrar = () => enTransaccionSegura(contextoDe(e, e.usuarioA), (tx) => tx.delete(condicionesDeCredito));

    expect(await errorDePostgres(cambiar({ limiteDeCredito: null, diasDeCredito: null }))).toBeUndefined();
    expect((await errorDePostgres(cambiar({ clienteId: e.otroClienteId })))?.code).toBe('42501');
    expect((await errorDePostgres(borrar()))?.code).toBe('42501');
  });
});

describe('las condiciones de la persona (por cuenta)', () => {
  it('una por cliente, que ven todas las empresas de la cuenta', async () => {
    const guardar = () =>
      enTransaccionSegura(contextoDe(e, e.usuarioA), (tx) =>
        tx.insert(condicionesDeCliente).values({ clienteId: e.clienteId, esTrabajador: true }),
      );
    await guardar();
    const vistas = await enTransaccionSegura(deLaOtraEmpresa(), (tx) => tx.select().from(condicionesDeCliente));

    expect(vistas).toHaveLength(1);
    expect(vistas[0]).toMatchObject({ esTrabajador: true, autorizacionDeDescuentoArchivoId: null });
    expect(await constraintDe(guardar())).toBe('condiciones_de_cliente_unico');
  });
});

describe('las retenciones de una venta (caja directa)', () => {
  const enLaDirecta = (numero: number, vendidaPor: string) =>
    ventaDeControl(e, {
      cajaId: e.cajaDirectaId,
      claseDeCaja: 'directa',
      turnoId: null,
      numero,
      numeroImpreso: `CV-${String(numero).padStart(6, '0')}`,
      vendidaPor,
    });
  const retencion = async (ventaId: string) => ({
    empresaId: e.empresaId,
    ventaId,
    cajaId: e.cajaDirectaId,
    claseDeCaja: 'directa' as const,
    retencionRecibidaId: await insertarRetencionRecibida(e),
    monto: '12.00',
  });
  const guardar = async (ventaId: string, usuarioId: string) => {
    const valores = await retencion(ventaId);
    return enTransaccionSegura(contextoDe(e, usuarioId), (tx) => tx.insert(retencionesDeVenta).values(valores));
  };

  it('cada vendedor ve solo las retenciones de lo suyo, y con alcance total, todas', async () => {
    const [deA] = await insertarVenta(e, enLaDirecta(801, e.usuarioA));
    const [deB] = await insertarVenta(e, enLaDirecta(802, e.usuarioB), contextoDe(e, e.usuarioB));
    await guardar(deA!.id, e.usuarioA);
    await guardar(deB!.id, e.usuarioB);
    const vistas = async (usuarioId: string, totales: string[] = []) =>
      (await enTransaccionSegura(contextoDe(e, usuarioId, totales), (tx) => tx.select().from(retencionesDeVenta)))
        .length;

    expect(await vistas(e.usuarioA)).toBe(1);
    expect(await vistas(e.usuarioB)).toBe(1);
    expect(await vistas(e.usuarioA, ['cuentas-por-cobrar.cajas'])).toBe(2);
  });

  it('una retención no se repite vigente, no es de cero y no se borra', async () => {
    const [venta] = await insertarVenta(e, enLaDirecta(803, e.usuarioA));
    const dato = await retencion(venta!.id);
    const insertar = (valores: typeof dato) =>
      enTransaccionSegura(contextoDe(e, e.usuarioA), (tx) => tx.insert(retencionesDeVenta).values(valores));
    await insertar(dato);

    expect(await constraintDe(insertar(dato))).toBe('retenciones_de_venta_retencion_unica');
    expect(
      await constraintDe(insertar({ ...dato, retencionRecibidaId: await insertarRetencionRecibida(e), monto: '0' })),
    ).toBe('retenciones_de_venta_monto_positivo');
    const borrar = enTransaccionSegura(contextoDe(e, e.usuarioA), (tx) => tx.delete(retencionesDeVenta));
    expect((await errorDePostgres(borrar))?.code).toBe('42501');
  });
});

type Fila = Record<string, unknown>;

describe('las funciones de las numeraciones', () => {
  let recibosDePago: string;
  beforeAll(async () => {
    const [fila] = await comoPropietario<{ id: string }>(
      `select id from cuentas_por_cobrar.numeraciones_de_control where empresa_id = $1 and documento = 'recibo_de_pago'`,
      [e.empresaId],
    );
    recibosDePago = fila!.id;
  });

  const llamar = (usuarioId: string, consulta: ReturnType<typeof sql>, empresaId = e.empresaId) =>
    enTransaccionSegura({ ...contextoDe(e, usuarioId), empresaId }, async (tx) => {
      const resultado = (await tx.execute(consulta)) as unknown as { rows: Fila[] };
      return resultado.rows[0]!;
    });
  const enUso = async (usuarioId: string, numeracionId: string, empresaId = e.empresaId) =>
    (
      await llamar(
        usuarioId,
        sql`select cuentas_por_cobrar.numeracion_en_uso(${numeracionId}::uuid) as en_uso`,
        empresaId,
      )
    ).en_uso;
  const continuidad = (usuarioId: string, numeracionId: string) =>
    llamar(usuarioId, sql`select * from cuentas_por_cobrar.continuidad_de_numeracion(${numeracionId}::uuid, 0)`);
  const recibo = (numero: number) =>
    cobroDeCartera(e, {
      forma: 'directo',
      medio: 'efectivo',
      claseDeRecibo: 'pago_de_control',
      numeracionId: recibosDePago,
      numero,
      numeroImpreso: `RP-${String(numero).padStart(6, '0')}`,
    });

  it('«en uso» lo ve también quien no ve la caja, y no revela nada de otra empresa', async () => {
    expect(await enUso(e.usuarioB, recibosDePago)).toBe(false);
    await insertarCobro(e, recibo(5));

    expect(await enUso(e.usuarioA, recibosDePago)).toBe(true);
    expect(await enUso(e.usuarioB, recibosDePago)).toBe(true);
    expect(await enUso(e.usuarioA, recibosDePago, e.otraEmpresaId)).toBe(false);
  });

  it('una venta que quien pregunta no ve (caja directa de otro) también cuenta como uso', async () => {
    const visibles = await enTransaccionSegura(contextoDe(e, e.usuarioB), (tx) =>
      tx.select({ n: ventas.numero }).from(ventas).where(eq(ventas.numeracionId, e.numeracionId)),
    );

    expect(visibles.map((v) => v.n)).toEqual([802]);
    expect(await enUso(e.usuarioB, e.numeracionId)).toBe(true);
  });

  it('la continuidad suma ventas y recibos, sale completa para quien no los ve y trae los faltantes', async () => {
    for (const numero of [10, 11, 14]) await insertarCobro(e, recibo(numero));
    await comoPropietario(
      `update cuentas_por_cobrar.cobros set estado = 'anulado', anulado_en = now(), anulado_por = $2,
         motivo_de_anulacion = 'Error', fecha_de_anulacion = current_date where empresa_id = $1 and numero = 11`,
      [e.empresaId, e.usuarioA],
    );

    expect(await continuidad(e.usuarioB, recibosDePago)).toMatchObject({
      primero: 5,
      ultimo: 14,
      emitidos: 4,
      vigentes: 3,
      anulados: 1,
      cantidad_de_faltantes: 6,
      faltantes: [6, 7, 8, 9, 12, 13],
    });
    expect(await continuidad(e.usuarioB, e.numeracionId)).toMatchObject({ primero: 801, ultimo: 803, emitidos: 3 });
    expect(await continuidad(e.usuarioA, e.numeracionId)).toEqual(await continuidad(e.usuarioB, e.numeracionId));
  });

  it('solo la aplicación puede ejecutarlas', async () => {
    const [fila] = await comoPropietario(
      `select has_function_privilege('public', 'cuentas_por_cobrar.numeracion_en_uso(uuid)', 'execute') as publico,
              has_function_privilege('arrancar_app', 'cuentas_por_cobrar.numeracion_en_uso(uuid)', 'execute') as app,
              has_function_privilege('public', 'cuentas_por_cobrar.continuidad_de_numeracion(uuid, integer)', 'execute') as publico2,
              has_function_privilege('arrancar_app', 'cuentas_por_cobrar.continuidad_de_numeracion(uuid, integer)', 'execute') as app2`,
    );

    expect(fila).toEqual({ publico: false, app: true, publico2: false, app2: true });
  });
});

describe('auditoría permanente de la cartera (migraciones 0004 y 0017)', () => {
  it('los recursos de cobros, castigos, documentos, saldos iniciales, devoluciones, ajustes y cruces están en el catálogo', async () => {
    const filas = await comoPropietario<{ recurso: string }>(
      `select recurso from core.recursos_de_auditoria_permanente
        where recurso in ('cuentas-por-cobrar.cobros', 'cuentas-por-cobrar.castigos', 'cuentas-por-cobrar.documentos',
                          'cuentas-por-cobrar.devoluciones', 'cuentas-por-cobrar.ajustes', 'cuentas-por-cobrar.cruces',
                          'cuentas-por-cobrar.saldos-iniciales')`,
    );

    expect(filas).toHaveLength(7);
  });
});
