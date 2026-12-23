/** Prueba de integración: las restricciones del medio de una devolución (§24.8-M.2). */
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { grupoConexiones } from '../../../core/base-datos/conexion.js';
import { enTransaccionSegura } from '../../../core/compartido/pruebas/en-transaccion-segura.js';
import { devoluciones } from './devoluciones.tablas.js';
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
  e = await armarEscenario('devolucionesmedio');
});

afterAll(async () => {
  await limpiarEscenario(e);
  await grupoConexiones.end();
});

const constraintDe = async (cambios: Record<string, unknown>) => {
  const valores = {
    empresaId: e.empresaId,
    clienteId: e.clienteId,
    numero: 1,
    anioDeNumero: 0,
    fecha: HOY,
    monto: '15.00',
    motivo: 'Devolución',
    ...cambios,
  };
  const operacion = enTransaccionSegura(contextoDe(e, e.usuarioA), (tx) =>
    tx.insert(devoluciones).values(valores as typeof devoluciones.$inferInsert),
  );
  return (await errorDePostgres(operacion))?.constraint;
};

describe('medio de una devolución', () => {
  it.each([
    ['otro medio', { medio: 'vale' }, 'devoluciones_medio_valido'],
    ['efectivo con movimiento', { medio: 'efectivo', movimientoId: randomUUID() }, 'devoluciones_movimiento_del_medio'],
    ['nota de débito sin movimiento', { medio: 'nota_de_debito' }, 'devoluciones_nota_con_movimiento'],
    ['transferencia sin referencia', { medio: 'transferencia' }, 'devoluciones_referencia_sin_movimiento'],
    ['movimiento de banco inexistente', { medio: 'cheque', movimientoId: randomUUID() }, 'devoluciones_movimiento_fk'],
  ])('rechaza %s', async (_caso, cambios, restriccion) => {
    expect(await constraintDe(cambios)).toBe(restriccion);
  });
});
