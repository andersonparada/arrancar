/**
 * Prueba de integración contra PostgreSQL: movimientos de caja y lotes de importación de ventas, con sus checks, únicos
 * y privilegios.
 */
import { createHash, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { grupoConexiones, type Transaccion } from '../../../core/base-datos/conexion.js';
import { enTransaccionSegura } from '../../../core/compartido/pruebas/en-transaccion-segura.js';
import { importacionesDeVentas } from './importaciones-de-ventas.tablas.js';
import { movimientosDeCaja } from './movimientos-de-caja.tablas.js';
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
  e = await armarEscenario('movimientosprueba');
});

afterAll(async () => {
  await limpiarEscenario(e);
  await grupoConexiones.end();
});

const hacer = <R>(consulta: (tx: Transaccion) => Promise<R>) =>
  enTransaccionSegura(contextoDe(e, e.usuarioA), consulta);
const constraintDe = async (operacion: Promise<unknown>) => (await errorDePostgres(operacion))?.constraint;
const codigoDe = async (operacion: Promise<unknown>) => (await errorDePostgres(operacion))?.code;

describe('movimientos de caja', () => {
  const movimiento = (cambios: Partial<typeof movimientosDeCaja.$inferInsert> = {}) => ({
    empresaId: e.empresaId,
    turnoId: e.turnoId,
    cajaId: e.cajaId,
    numero: Math.floor(Math.random() * 1e6),
    anioDeNumero: 0,
    tipo: 'retiro' as const,
    confirmacion: 'no_aplica' as const,
    medioId: e.medioId,
    monto: '20.00',
    ...cambios,
  });
  const crear = (cambios: Partial<typeof movimientosDeCaja.$inferInsert> = {}) =>
    enTransaccionSegura(contextoDe(e, e.usuarioA, ['cuentas-por-cobrar.cajas']), (tx) =>
      tx.insert(movimientosDeCaja).values(movimiento(cambios)).returning(),
    );

  it.each([
    [
      'un depósito sin pasar por «en tránsito»',
      { tipo: 'deposito' as const },
      'movimientos_de_caja_confirmacion_segun_tipo',
    ],
    [
      'un retiro marcado en tránsito',
      { confirmacion: 'en_transito' as const },
      'movimientos_de_caja_confirmacion_segun_tipo',
    ],
    ['un gasto sin concepto', { tipo: 'gasto' as const }, 'movimientos_de_caja_concepto_en_ingreso_y_gasto'],
    ['un monto de cero', { monto: '0' }, 'movimientos_de_caja_monto_positivo'],
    [
      'un confirmado sin quién ni cuándo',
      { tipo: 'traslado' as const, confirmacion: 'confirmado' as const },
      'movimientos_de_caja_confirmado_coherente',
    ],
    ['un tipo desconocido', { tipo: 'regalo' as never }, 'movimientos_de_caja_tipo_valido'],
  ])('rechaza %s', async (_caso, cambios, restriccion) => {
    expect(await constraintDe(crear(cambios as never))).toBe(restriccion);
  });

  it('un traslado en tránsito se guarda; la clave de idempotencia no se repite y nada se borra', async () => {
    const clave = randomUUID();
    const [traslado] = await crear({ tipo: 'traslado', confirmacion: 'en_transito', claveDeIdempotencia: clave });

    expect(traslado).toMatchObject({ confirmacion: 'en_transito', estado: 'vigente' });
    expect(await constraintDe(crear({ claveDeIdempotencia: clave }))).toBe('movimientos_de_caja_idempotencia_unica');
    expect(await codigoDe(hacer((tx) => tx.delete(movimientosDeCaja)))).toBe('42501');
  });

  it('una caja sin acceso no registra movimientos', async () => {
    const sinAcceso = enTransaccionSegura(contextoDe(e, e.usuarioB), (tx) =>
      tx.insert(movimientosDeCaja).values(movimiento()),
    );

    await expect(sinAcceso).rejects.toThrow();
  });
});

describe('importaciones de ventas', () => {
  const lote = (cambios: Partial<typeof importacionesDeVentas.$inferInsert> = {}) => ({
    empresaId: e.empresaId,
    subtipo: 'xml' as const,
    sha256: createHash('sha256').update(randomUUID()).digest('hex'),
    nombreDelArchivo: 'ventas.zip',
    fechaDeInicio: HOY,
    documentos: 2,
    lineas: 3,
    total: '300.00',
    emisionDesde: HOY,
    emisionHasta: HOY,
    parametros: {},
    ...cambios,
  });
  const crear = (cambios: Partial<typeof importacionesDeVentas.$inferInsert> = {}) =>
    hacer((tx) => tx.insert(importacionesDeVentas).values(lote(cambios)).returning());

  it.each([
    ['un Excel sin su archivo', { subtipo: 'excel' as const }, 'importaciones_de_ventas_archivo_en_excel'],
    ['un sha-256 mal escrito', { sha256: 'xyz' }, 'importaciones_de_ventas_sha256_valido'],
    ['más documentos que líneas', { documentos: 5, lineas: 3 }, 'importaciones_de_ventas_documentos_positivos'],
    ['fechas al revés', { emisionDesde: '2026-12-01' }, 'importaciones_de_ventas_fechas_en_orden'],
  ])('rechaza %s', async (_caso, cambios, restriccion) => {
    expect(await constraintDe(crear(cambios as never))).toBe(restriccion);
  });

  it('el mismo archivo no se importa dos veces y el lote es solo rastro: no se cambia ni se borra', async () => {
    const [primero] = await crear();

    expect(await constraintDe(crear({ sha256: primero!.sha256 }))).toBe('importaciones_de_ventas_sha256_unico');
    expect(await codigoDe(hacer((tx) => tx.update(importacionesDeVentas).set({ total: '1.00' })))).toBe('42501');
    expect(await codigoDe(hacer((tx) => tx.delete(importacionesDeVentas)))).toBe('42501');
  });
});
