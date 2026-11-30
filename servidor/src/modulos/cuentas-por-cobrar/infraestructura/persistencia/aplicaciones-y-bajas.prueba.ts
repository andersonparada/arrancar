/**
 * Prueba de integración contra PostgreSQL: lo que cuelga de los cobros y los documentos de la cartera (aplicaciones,
 * retenciones, cruces de saldo, devoluciones, ajustes, castigos y recuperaciones), con sus checks, únicos y llaves
 * compuestas por cliente.
 */
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { grupoConexiones } from '../../../core/base-datos/conexion.js';
import { enTransaccionSegura } from '../../../core/compartido/pruebas/en-transaccion-segura.js';
import type { AnyPgTable } from 'drizzle-orm/pg-core';
import { ajustesDeSaldo } from './ajustes-de-saldo.tablas.js';
import { aplicacionesDeAbonos, aplicacionesDeCobros } from './aplicaciones.tablas.js';
import { documentoDeCartera, documentoYCobro, insertarDocumento } from './cartera.soporte.js';
import { castigos, recuperaciones } from './castigos.tablas.js';
import { crucesDeSaldo } from './cruces-de-saldo.tablas.js';
import { devoluciones, devolucionesDeSaldo } from './devoluciones.tablas.js';
import {
  armarEscenario,
  contextoDe,
  errorDePostgres,
  HOY,
  limpiarEscenario,
  type Escenario,
} from './escenario.soporte.js';
import { retencionesAplicadas } from './retenciones-aplicadas.tablas.js';

let e: Escenario;

beforeAll(async () => {
  e = await armarEscenario('aplicacionesybajas');
});

afterAll(async () => {
  await limpiarEscenario(e);
  await grupoConexiones.end();
});

let consecutivo = 0;
const numero = () => ++consecutivo;
const meter = (tabla: AnyPgTable, valores: object) =>
  enTransaccionSegura(
    contextoDe(e, e.usuarioA),
    async (tx) =>
      (await tx
        .insert(tabla)
        .values(valores as never)
        .returning()) as never[],
  );
const constraintDe = async (operacion: Promise<unknown>) => (await errorDePostgres(operacion))?.constraint;
const base = (c: { documento: { id: string }; cobro: { id: string } }) => ({
  empresaId: e.empresaId,
  clienteId: e.clienteId,
  cobroId: c.cobro.id,
  cargoId: c.documento.id,
  monto: '25.00',
  fecha: HOY,
});

describe('las aplicaciones de un cobro', () => {
  it('se guardan, no se repiten vigentes y se pueden volver a hacer tras quitarlas', async () => {
    const c = await documentoYCobro(e);
    const [primera] = (await meter(aplicacionesDeCobros, base(c))) as { id: string }[];

    expect(await constraintDe(meter(aplicacionesDeCobros, base(c)))).toBe('aplicaciones_de_cobros_vigente_unico');
    expect(await errorDePostgres(meter(aplicacionesDeCobros, { ...base(c), vigente: false }))).toBeUndefined();
    expect(
      await errorDePostgres(meter(aplicacionesDeCobros, { ...base(c), trasladadaDeId: primera!.id, vigente: false })),
    ).toBeUndefined();
  });

  it.each([
    ['con monto cero', { monto: '0' }, 'aplicaciones_de_cobros_monto_positivo'],
    ['en dólares', { moneda: 'USD' }, 'aplicaciones_de_cobros_solo_quetzales'],
    [
      'de una aplicación trasladada que no existe',
      { trasladadaDeId: randomUUID() },
      'aplicaciones_de_cobros_trasladada_de_fk',
    ],
    ['de un cruce que no existe', { cruceId: randomUUID() }, 'aplicaciones_de_cobros_cruce_fk'],
  ] as const)('rechaza una aplicación %s', async (_caso, cambios, restriccion) => {
    const c = await documentoYCobro(e);

    expect(await constraintDe(meter(aplicacionesDeCobros, { ...base(c), ...cambios }))).toBe(restriccion);
  });

  it('el cobro y el cargo son del mismo cliente, y nada se borra', async () => {
    const c = await documentoYCobro(e);
    const [deOtro] = await insertarDocumento(e, documentoDeCartera(e, { clienteId: e.otroClienteId }));

    expect(await constraintDe(meter(aplicacionesDeCobros, { ...base(c), cargoId: deOtro!.id }))).toBe(
      'aplicaciones_de_cobros_cargo_fk',
    );
    expect(await constraintDe(meter(aplicacionesDeCobros, { ...base(c), clienteId: e.otroClienteId }))).toMatch(
      /aplicaciones_de_cobros_(cobro|cargo)_fk/,
    );
    const borrar = enTransaccionSegura(contextoDe(e, e.usuarioA), (tx) => tx.delete(aplicacionesDeCobros));
    expect((await errorDePostgres(borrar))?.code).toBe('42501');
  });

  it('una aplicación que nace de un cruce apunta a él, y el cruce es de ese cobro y ese cargo', async () => {
    const c = await documentoYCobro(e);
    const cruce = { ...base(c), numero: numero(), anioDeNumero: 0, motivo: 'El cliente pagó con otro recibo' };
    const [creado] = (await meter(crucesDeSaldo, cruce)) as { id: string }[];

    expect(await errorDePostgres(meter(aplicacionesDeCobros, { ...base(c), cruceId: creado!.id }))).toBeUndefined();
    expect(await constraintDe(meter(crucesDeSaldo, { ...cruce, numero: cruce.numero }))).toBe(
      'cruces_de_saldo_numero_unico',
    );
    expect(await constraintDe(meter(crucesDeSaldo, { ...cruce, numero: numero(), motivo: '' }))).toBe(
      'cruces_de_saldo_motivo_largo',
    );
    expect(await constraintDe(meter(crucesDeSaldo, { ...cruce, numero: numero(), monto: '0' }))).toBe(
      'cruces_de_saldo_monto_positivo',
    );
    const [deOtro] = await insertarDocumento(e, documentoDeCartera(e, { clienteId: e.otroClienteId }));
    expect(await constraintDe(meter(crucesDeSaldo, { ...cruce, numero: numero(), cargoId: deOtro!.id }))).toBe(
      'cruces_de_saldo_cargo_fk',
    );
  });
});

describe('las aplicaciones de un abono y las retenciones', () => {
  const abonoYCargo = async () => {
    const [cargo] = await insertarDocumento(e, documentoDeCartera(e));
    const [abono] = await insertarDocumento(
      e,
      documentoDeCartera(e, { clase: 'abono', tipo: 'nota_de_credito', vencimiento: null, saldoAlInicio: null }),
    );
    return {
      empresaId: e.empresaId,
      clienteId: e.clienteId,
      abonoId: abono!.id,
      cargoId: cargo!.id,
      monto: '10.00',
      fecha: HOY,
    };
  };

  it('un abono se aplica a un cargo del mismo cliente, una vez, y nunca a sí mismo', async () => {
    const aplicacion = await abonoYCargo();
    const [deOtro] = await insertarDocumento(e, documentoDeCartera(e, { clienteId: e.otroClienteId }));

    expect(await errorDePostgres(meter(aplicacionesDeAbonos, aplicacion))).toBeUndefined();
    expect(await constraintDe(meter(aplicacionesDeAbonos, aplicacion))).toBe('aplicaciones_de_abonos_vigente_unico');
    expect(await constraintDe(meter(aplicacionesDeAbonos, { ...aplicacion, cargoId: deOtro!.id }))).toBe(
      'aplicaciones_de_abonos_cargo_fk',
    );
    expect(await constraintDe(meter(aplicacionesDeAbonos, { ...aplicacion, abonoId: aplicacion.cargoId }))).toBe(
      'aplicaciones_de_abonos_distintos',
    );
  });

  it('una retención recibida baja el saldo una sola vez mientras esté vigente', async () => {
    const c = await documentoYCobro(e);
    const retencion = { ...base(c), retencionRecibidaId: randomUUID() };

    expect(await errorDePostgres(meter(retencionesAplicadas, retencion))).toBeUndefined();
    expect(await constraintDe(meter(retencionesAplicadas, { ...retencion, cobroId: c.cobro.id }))).toBe(
      'retenciones_aplicadas_retencion_unica',
    );
    expect(await errorDePostgres(meter(retencionesAplicadas, { ...retencion, vigente: false }))).toBeUndefined();
    expect(
      await constraintDe(meter(retencionesAplicadas, { ...base(c), retencionRecibidaId: randomUUID(), monto: '0' })),
    ).toBe('retenciones_aplicadas_monto_positivo');
  });
});

describe('devoluciones y ajustes', () => {
  const devolucion = () => ({
    empresaId: e.empresaId,
    clienteId: e.clienteId,
    numero: numero(),
    anioDeNumero: 0,
    fecha: HOY,
    monto: '15.00',
    motivo: 'Devolución de lo cobrado de más',
  });

  it('una devolución sale de un cobro o de un abono del mismo cliente, de uno de los dos', async () => {
    const c = await documentoYCobro(e);
    const [creada] = (await meter(devoluciones, devolucion())) as { id: string }[];
    const parte = { empresaId: e.empresaId, clienteId: e.clienteId, devolucionId: creada!.id, monto: '15.00' };

    expect(await errorDePostgres(meter(devolucionesDeSaldo, { ...parte, cobroId: c.cobro.id }))).toBeUndefined();
    expect(await constraintDe(meter(devolucionesDeSaldo, parte))).toBe('devoluciones_de_saldo_un_origen');
    expect(
      await constraintDe(meter(devolucionesDeSaldo, { ...parte, cobroId: c.cobro.id, abonoId: c.documento.id })),
    ).toBe('devoluciones_de_saldo_un_origen');
    expect(
      await constraintDe(meter(devolucionesDeSaldo, { ...parte, clienteId: e.otroClienteId, cobroId: c.cobro.id })),
    ).toMatch(/devoluciones_de_saldo_(devolucion|cobro)_fk/);
  });

  it.each([
    ['con monto cero', { monto: '0' }, 'devoluciones_monto_positivo'],
    ['sin motivo', { motivo: '' }, 'devoluciones_motivo_largo'],
    ['en dólares', { moneda: 'USD' }, 'devoluciones_solo_quetzales'],
    ['anulada sin quién ni por qué', { estado: 'anulado' }, 'devoluciones_anulacion_completa'],
    ['con un movimiento de banco que no existe', { movimientoId: randomUUID() }, 'devoluciones_movimiento_fk'],
  ] as const)('rechaza una devolución %s', async (_caso, cambios, restriccion) => {
    expect(await constraintDe(meter(devoluciones, { ...devolucion(), ...cambios }))).toBe(restriccion);
  });

  it('el ajuste de diferencia menor nace de un cobro; la baja de un abono, no', async () => {
    const c = await documentoYCobro(e);
    const ajuste = {
      empresaId: e.empresaId,
      clienteId: e.clienteId,
      documentoId: c.documento.id,
      monto: '0.50',
      fecha: HOY,
      causa: 'diferencia_menor',
      motivo: 'Centavos',
    };

    expect(await errorDePostgres(meter(ajustesDeSaldo, { ...ajuste, cobroId: c.cobro.id }))).toBeUndefined();
    expect(await constraintDe(meter(ajustesDeSaldo, { ...ajuste, causa: 'baja_de_abono', cobroId: c.cobro.id }))).toBe(
      'ajustes_de_saldo_cobro_solo_en_diferencia',
    );
    expect(await constraintDe(meter(ajustesDeSaldo, { ...ajuste, causa: 'compensado' }))).toBe(
      'ajustes_de_saldo_causa_valida',
    );
    expect(await constraintDe(meter(ajustesDeSaldo, { ...ajuste, clienteId: e.otroClienteId }))).toBe(
      'ajustes_de_saldo_documento_fk',
    );
    expect(await constraintDe(meter(ajustesDeSaldo, { ...ajuste, trasladadoDeId: randomUUID() }))).toBe(
      'ajustes_de_saldo_trasladado_de_fk',
    );
  });
});

describe('castigos y recuperaciones', () => {
  const castigo = (cargoId: string) => ({
    empresaId: e.empresaId,
    clienteId: e.clienteId,
    cargoId,
    numero: numero(),
    anioDeNumero: 0,
    fecha: HOY,
    monto: '60.00',
    causa: 'gestion_agotada',
    motivo: 'El cliente no responde',
    respaldo: 'Tres llamadas y una carta',
    regimenIsrDeLaEmpresa: 'opcional_simplificado',
  });

  it.each([
    ['sin respaldo', { respaldo: '' }, 'castigos_respaldo_largo'],
    ['con una causa desconocida', { causa: 'capricho' }, 'castigos_causa_valida'],
    ['con monto cero', { monto: '0' }, 'castigos_monto_positivo'],
    ['de un cargo de otro cliente', { clienteId: 'otro' }, 'castigos_cargo_fk'],
  ] as const)('rechaza un castigo %s', async (_caso, cambios, restriccion) => {
    const c = await documentoYCobro(e);
    const valores = { ...castigo(c.documento.id), ...cambios };
    if (valores.clienteId === 'otro') valores.clienteId = e.otroClienteId;

    expect(await constraintDe(meter(castigos, valores))).toBe(restriccion);
  });

  it('un castigo lleva un número único y se recupera de a poco', async () => {
    const c = await documentoYCobro(e);
    const [creado] = (await meter(castigos, castigo(c.documento.id))) as { id: string; numero: number }[];
    const recuperacion = {
      empresaId: e.empresaId,
      castigoId: creado!.id,
      fecha: HOY,
      monto: '20.00',
      motivo: 'Pagó una parte',
    };

    expect(await constraintDe(meter(castigos, { ...castigo(c.documento.id), numero: creado!.numero }))).toBe(
      'castigos_numero_unico',
    );
    expect(await errorDePostgres(meter(recuperaciones, recuperacion))).toBeUndefined();
    expect(await constraintDe(meter(recuperaciones, { ...recuperacion, castigoId: randomUUID() }))).toBe(
      'recuperaciones_castigo_fk',
    );
    expect(await constraintDe(meter(recuperaciones, { ...recuperacion, monto: '0' }))).toBe(
      'recuperaciones_monto_positivo',
    );
  });
});
