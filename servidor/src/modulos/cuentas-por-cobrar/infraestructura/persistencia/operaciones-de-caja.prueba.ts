/**
 * Prueba de integración contra PostgreSQL: funciones de la empresa, inventarios periódicos, turnos, arqueos,
 * autorizaciones, movimientos de caja e importaciones, con sus checks, únicos, privilegios y la función de
 * `preparar_empresa`, que la aplicación no puede llamar.
 */
import { createHash, randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { configuracion } from '../../../../configuracion.js';
import { grupoConexiones, type Transaccion } from '../../../core/base-datos/conexion.js';
import { enTransaccionSegura } from '../../../core/compartido/pruebas/en-transaccion-segura.js';
import { autorizacionesDeCaja } from './autorizaciones-de-caja.tablas.js';
import { funcionesDeEmpresa, inventariosPeriodicos } from './funciones-de-empresa.tablas.js';
import { arqueos, turnos } from './turnos.tablas.js';
import {
  armarEscenario,
  contextoDe,
  errorDePostgres,
  HOY,
  limpiarEscenario,
  type Escenario,
} from './escenario.soporte.js';

let e: Escenario;

beforeAll(async () => {
  e = await armarEscenario('operacionesprueba');
});

afterAll(async () => {
  await limpiarEscenario(e);
  await grupoConexiones.end();
});

const hacer = <R>(consulta: (tx: Transaccion) => Promise<R>) =>
  enTransaccionSegura(contextoDe(e, e.usuarioA), consulta);
const constraintDe = async (operacion: Promise<unknown>) => (await errorDePostgres(operacion))?.constraint;
const codigoDe = async (operacion: Promise<unknown>) => (await errorDePostgres(operacion))?.code;

describe('funciones de la empresa', () => {
  it('la aplicación solo cambia las cuatro funciones: no inserta ni borra filas', async () => {
    const insertar = hacer((tx) =>
      tx
        .insert(funcionesDeEmpresa)
        .values({ empresaId: e.otraEmpresaId, caja: true, credito: true, cartera: true, controlDeExistencias: true }),
    );
    const borrar = hacer((tx) => tx.delete(funcionesDeEmpresa).where(eq(funcionesDeEmpresa.empresaId, e.empresaId)));
    const encender = hacer((tx) =>
      tx.update(funcionesDeEmpresa).set({ caja: true }).where(eq(funcionesDeEmpresa.empresaId, e.empresaId)),
    );

    expect(await codigoDe(insertar)).toBe('42501');
    expect(await codigoDe(borrar)).toBe('42501');
    expect(await codigoDe(encender)).toBeUndefined();
  });

  it('la función del disparador no la puede llamar la aplicación ni nadie fuera de un disparador', async () => {
    const aplicacion = new pg.Client({ connectionString: configuracion.DATABASE_URL });
    await aplicacion.connect();
    try {
      const error = await errorDePostgres(aplicacion.query('select cuentas_por_cobrar.preparar_empresa()'));

      expect(error?.code).toBe('42501');
    } finally {
      await aplicacion.end();
    }
  });
});

describe('inventarios periódicos', () => {
  const conteo = (cambios: Partial<typeof inventariosPeriodicos.$inferInsert> = {}) => ({
    empresaId: e.empresaId,
    fecha: HOY,
    tipo: 'cierre' as const,
    valor: '1500.00',
    contadoPor: e.usuarioA,
    autorizadoPor: e.usuarioB,
    motivo: 'Conteo al cierre del mes',
    ...cambios,
  });
  const crear = (cambios: Partial<typeof inventariosPeriodicos.$inferInsert> = {}) =>
    hacer((tx) => tx.insert(inventariosPeriodicos).values(conteo(cambios)).returning());

  it('uno vigente por fecha y tipo, con valor no negativo y motivo; se anula, no se borra', async () => {
    const [primero] = await crear();

    expect(await constraintDe(crear())).toBe('inventarios_periodicos_fecha_tipo_unico');
    expect(await constraintDe(crear({ tipo: 'cambio_de_control', valor: '-1' }))).toBe(
      'inventarios_periodicos_valor_no_negativo',
    );
    expect(await constraintDe(crear({ tipo: 'cambio_de_control', motivo: '' }))).toBe(
      'inventarios_periodicos_motivo_largo',
    );
    expect(
      await codigoDe(hacer((tx) => tx.delete(inventariosPeriodicos).where(eq(inventariosPeriodicos.id, primero!.id)))),
    ).toBe('42501');
    await hacer((tx) =>
      tx
        .update(inventariosPeriodicos)
        .set({ estado: 'anulada', anuladoEn: new Date(), anuladoPor: e.usuarioA, motivoDeAnulacion: 'Mal contado' })
        .where(eq(inventariosPeriodicos.id, primero!.id)),
    );
    expect(await constraintDe(crear())).toBeUndefined();
  });
});

describe('turnos y arqueos', () => {
  const alcance = ['cuentas-por-cobrar.cajas'];
  const arqueo = (cambios: Partial<typeof arqueos.$inferInsert> = {}) => ({
    empresaId: e.empresaId,
    turnoId: e.turnoId,
    cajaId: e.cajaId,
    clase: 'parcial' as const,
    arqueadoPor: e.usuarioA,
    efectivoContado: '100.00',
    efectivoEsperado: '90.00',
    diferencia: '10.00',
    ...cambios,
  });
  const contar = (cambios: Partial<typeof arqueos.$inferInsert> = {}) =>
    enTransaccionSegura(contextoDe(e, e.usuarioA, alcance), (tx) =>
      tx.insert(arqueos).values(arqueo(cambios)).returning(),
    );

  it('una caja tiene un solo turno abierto', async () => {
    const abrir = enTransaccionSegura(contextoDe(e, e.usuarioA, alcance), (tx) =>
      tx.insert(turnos).values({
        empresaId: e.empresaId,
        cajaId: e.cajaId,
        numero: 2,
        anioDeNumero: 0,
        responsableId: e.usuarioA,
        fechaDeOperacion: HOY,
        fondoInicial: '50',
      }),
    );

    expect(await constraintDe(abrir)).toBe('turnos_uno_abierto');
  });

  it('un turno cerrado dice cuándo y con qué foto cerró', async () => {
    const cerrar = (cambios: Partial<typeof turnos.$inferInsert>) =>
      enTransaccionSegura(contextoDe(e, e.usuarioA, alcance), (tx) =>
        tx.update(turnos).set(cambios).where(eq(turnos.id, e.turnoId)),
      );

    expect(await constraintDe(cerrar({ estado: 'cerrado' }))).toBe('turnos_cierre_coherente');
    expect(await constraintDe(cerrar({ estado: 'cerrado', cerradoEn: new Date() }))).toBe(
      'turnos_foto_de_cierre_coherente',
    );
  });

  it('la diferencia del arqueo es lo contado menos lo esperado, para el efectivo y para los cheques', async () => {
    expect(await constraintDe(contar({ diferencia: '5.00' }))).toBe('arqueos_diferencia_cuadra');
    expect(await constraintDe(contar({ chequesContados: '10.00', diferenciaDeCheques: '0.00' }))).toBe(
      'arqueos_diferencia_de_cheques_cuadra',
    );
    expect(await constraintDe(contar({ chequesContados: '10.00', diferenciaDeCheques: '10.00' }))).toBeUndefined();
  });

  it('los desgloses tienen un tope de renglones', async () => {
    const demasiados = Array.from({ length: 41 }, (_, i) => ({ denominacion: i + 1, cantidad: 1 }));

    expect(await constraintDe(contar({ conteo: demasiados }))).toBe('arqueos_conteo_acotado');
  });

  it('un turno tiene un solo arqueo de cierre vigente', async () => {
    await contar({ clase: 'de_cierre' });

    expect(await constraintDe(contar({ clase: 'de_cierre' }))).toBe('arqueos_un_cierre_vigente');
    expect(await codigoDe(enTransaccionSegura(contextoDe(e, e.usuarioA, alcance), (tx) => tx.delete(arqueos)))).toBe(
      '42501',
    );
  });
});

describe('autorizaciones de una segunda persona', () => {
  const autorizacion = (cambios: Partial<typeof autorizacionesDeCaja.$inferInsert> = {}) => ({
    empresaId: e.empresaId,
    cajaId: e.cajaId,
    accion: 'anular_venta' as const,
    hashDeOperacion: createHash('sha256').update(randomUUID()).digest('hex'),
    solicitadaPor: e.usuarioA,
    autorizadaPor: e.usuarioB,
    autoaprobada: false,
    expiraEn: new Date(Date.now() + 300_000),
    ...cambios,
  });
  const crear = (cambios: Partial<typeof autorizacionesDeCaja.$inferInsert> = {}) =>
    hacer((tx) => tx.insert(autorizacionesDeCaja).values(autorizacion(cambios)).returning());

  it.each([
    [
      'una autoaprobada que no es de la misma persona',
      { autoaprobada: true },
      'autorizaciones_de_caja_autoaprobada_coherente',
    ],
    [
      'una distinta marcada como no autoaprobada',
      { autorizadaPor: 'A', autoaprobada: false },
      'autorizaciones_de_caja_autoaprobada_coherente',
    ],
    ['una acción desconocida', { accion: 'regalar' as never }, 'autorizaciones_de_caja_accion_valida'],
    ['una huella que no es sha-256', { hashDeOperacion: 'abc' }, 'autorizaciones_de_caja_hash_valido'],
    ['un monto negativo', { monto: '-1' }, 'autorizaciones_de_caja_monto_no_negativo'],
  ])('rechaza %s', async (_caso, cambios, restriccion) => {
    const ajustados = { ...cambios, ...('autorizadaPor' in cambios ? { autorizadaPor: e.usuarioA } : {}) };

    expect(await constraintDe(crear(ajustados as never))).toBe(restriccion);
  });

  it('en la caja directa cada vendedor pide y ve solo sus autorizaciones, sin tener la caja asignada', async () => {
    const deA = enTransaccionSegura(contextoDe(e, e.usuarioA), (tx) =>
      tx
        .insert(autorizacionesDeCaja)
        .values(autorizacion({ cajaId: e.cajaDirectaId, solicitadaPor: e.usuarioA, autorizadaPor: e.usuarioB }))
        .returning(),
    );
    const aNombreDeOtro = enTransaccionSegura(contextoDe(e, e.usuarioB), (tx) =>
      tx
        .insert(autorizacionesDeCaja)
        .values(autorizacion({ cajaId: e.cajaDirectaId, solicitadaPor: e.usuarioA, autorizadaPor: e.usuarioB }))
        .returning(),
    );

    expect(await deA).toHaveLength(1);
    expect(await codigoDe(aNombreDeOtro)).toBe('42501');
    const deB = await enTransaccionSegura(contextoDe(e, e.usuarioB), (tx) =>
      tx
        .insert(autorizacionesDeCaja)
        .values(autorizacion({ cajaId: e.cajaDirectaId, solicitadaPor: e.usuarioB, autorizadaPor: e.usuarioA }))
        .returning(),
    );
    const vistas = (usuarioId: string) =>
      enTransaccionSegura(contextoDe(e, usuarioId), (tx) =>
        tx.select().from(autorizacionesDeCaja).where(eq(autorizacionesDeCaja.cajaId, e.cajaDirectaId)),
      );

    expect((await vistas(e.usuarioA)).map((a) => a.solicitadaPor)).toEqual([e.usuarioA]);
    expect((await vistas(e.usuarioB)).map((a) => a.id)).toEqual([deB[0]!.id]);
  });

  it('solo se marca como usada: ni se borra ni se cambia nada más', async () => {
    const [fila] = await crear({ accion: 'retrofechar_a_anio_cerrado' });
    const cambiar = (cambios: Partial<typeof autorizacionesDeCaja.$inferInsert>) =>
      hacer((tx) => tx.update(autorizacionesDeCaja).set(cambios).where(eq(autorizacionesDeCaja.id, fila!.id)));

    expect(await codigoDe(cambiar({ monto: '1.00' }))).toBe('42501');
    expect(await codigoDe(hacer((tx) => tx.delete(autorizacionesDeCaja)))).toBe('42501');
    expect(await codigoDe(cambiar({ usadaEn: new Date() }))).toBeUndefined();
  });
});
