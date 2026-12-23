/**
 * Prueba de integración contra PostgreSQL: los checks, las llaves y los privilegios de `documentos` de la cartera, y
 * las llaves entre ventas y cartera (`ventas.cargo_id`, `documentos.venta_id`).
 */
import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { grupoConexiones } from '../../../core/base-datos/conexion.js';
import { enTransaccionSegura } from '../../../core/compartido/pruebas/en-transaccion-segura.js';
import { documentoDeCartera, insertarDocumento } from './cartera.soporte.js';
import { documentosDeCartera } from './documentos-de-cartera.tablas.js';
import {
  armarEscenario,
  contextoDe,
  errorDePostgres,
  insertarVenta,
  limpiarEscenario,
  ventaDeControl,
  type Escenario,
} from './escenario.soporte.js';
import { ventas } from './ventas.tablas.js';

let e: Escenario;

beforeAll(async () => {
  e = await armarEscenario('documentoscartera');
});

afterAll(async () => {
  await limpiarEscenario(e);
  await grupoConexiones.end();
});

const constraintDe = async (operacion: Promise<unknown>) => (await errorDePostgres(operacion))?.constraint;
const cambiar = (id: string, valores: Partial<typeof documentosDeCartera.$inferInsert>) =>
  enTransaccionSegura(contextoDe(e, e.usuarioA), (tx) =>
    tx.update(documentosDeCartera).set(valores).where(eq(documentosDeCartera.id, id)),
  );

describe('un documento por cobrar', () => {
  it('se guarda como cargo de saldo inicial, en quetzales y vigente', async () => {
    const [documento] = await insertarDocumento(e, documentoDeCartera(e));

    expect(documento).toMatchObject({
      clase: 'cargo',
      estado: 'vigente',
      moneda: 'GTQ',
      destino: 'cuentas-por-cobrar',
    });
  });

  it.each([
    ['con un origen desconocido', { origen: 'otro' }, 'documentos_origen_valido'],
    ['del libro sin su documento', { origen: 'libro_de_ventas', saldoAlInicio: null }, 'documentos_libro_segun_origen'],
    ['que hereda un vencimiento sin venir del libro', { heredaVencimiento: true }, 'documentos_vencimiento_heredado'],
    [
      'de una venta de control sin la venta',
      { origen: 'venta_de_control', tipo: 'comprobante_interno', saldoAlInicio: null },
      'documentos_venta_segun_origen',
    ],
    ['de saldo inicial con un tipo que no admite', { tipo: 'recibo' }, 'documentos_tipo_de_saldo_inicial'],
    [
      'de «sin auxiliar» sin su documento del libro',
      { origen: 'sin_auxiliar', ingresadoEl: '2026-03-01' },
      'documentos_libro_segun_origen',
    ],
    ['de «sin auxiliar» sin el día del ingreso', { origen: 'sin_auxiliar' }, 'documentos_ingresado_segun_origen'],
    ['con un saldo al inicio mayor que el total', { saldoAlInicio: '150.00' }, 'documentos_saldo_al_inicio_valido'],
    ['con total cero', { total: '0', saldoAlInicio: null }, 'documentos_total_positivo'],
    ['cargo sin vencimiento', { vencimiento: null }, 'documentos_vencimiento_solo_en_cargos'],
    [
      'abono con vencimiento',
      { clase: 'abono', tipo: 'nota_de_credito', saldoAlInicio: null },
      'documentos_vencimiento_solo_en_cargos',
    ],
    ['con vencimiento anterior a la emisión', { vencimiento: '2026-11-01' }, 'documentos_vencimiento_posterior'],
    ['con contraseña sin fecha', { contrasenaDelCliente: 'C-1' }, 'documentos_contrasena_con_fecha'],
    [
      'abono con fecha probable de pago',
      {
        clase: 'abono',
        tipo: 'nota_de_credito',
        vencimiento: null,
        saldoAlInicio: null,
        fechaProbableDePago: '2026-12-01',
      },
      'documentos_contrasena_solo_en_cargos',
    ],
    ['en dólares', { moneda: 'USD' }, 'documentos_solo_quetzales'],
    ['anulado sin quién ni por qué', { estado: 'anulado' }, 'documentos_anulacion_completa'],
    ['sustituido sin su sustituto', { estado: 'sustituido' }, 'documentos_sustitucion_completa'],
  ] as const)('rechaza un documento %s', async (_caso, cambios, restriccion) => {
    const error = await constraintDe(insertarDocumento(e, documentoDeCartera(e, cambios as never)));

    expect(error).toBe(restriccion);
  });

  it('un abono o un sustituto solo apuntan a documentos del mismo cliente', async () => {
    const [cargo] = await insertarDocumento(e, documentoDeCartera(e));
    const [deOtro] = await insertarDocumento(e, documentoDeCartera(e, { clienteId: e.otroClienteId }));
    const abono = documentoDeCartera(e, {
      clase: 'abono',
      tipo: 'nota_de_credito',
      vencimiento: null,
      saldoAlInicio: null,
    });

    expect(await constraintDe(insertarDocumento(e, { ...abono, documentoAfectadoId: deOtro!.id }))).toBe(
      'documentos_afectado_fk',
    );
    expect(await errorDePostgres(insertarDocumento(e, { ...abono, documentoAfectadoId: cargo!.id }))).toBeUndefined();
    expect(
      await constraintDe(
        cambiar(cargo!.id, { estado: 'sustituido', sustituidoPorId: deOtro!.id, sustituidoEl: '2026-11-21' }),
      ),
    ).toBe('documentos_sustituido_por_fk');
    expect(
      await errorDePostgres(
        cambiar(deOtro!.id, { estado: 'sustituido', sustituidoPorId: cargo!.id, sustituidoEl: '2026-11-21' }),
      ),
    ).toBeDefined();
  });

  it('un cliente de otra cuenta no pasa la llave', async () => {
    const error = await constraintDe(insertarDocumento(e, documentoDeCartera(e, { clienteId: randomUUID() })));

    expect(error).toBe('documentos_cliente_fk');
  });

  it('se anula sin borrarse, y no se cambian su total ni su cliente', async () => {
    const [documento] = await insertarDocumento(e, documentoDeCartera(e));
    const anular = cambiar(documento!.id, {
      estado: 'anulado',
      anuladoEn: new Date(),
      anuladoPor: e.usuarioA,
      motivoDeAnulacion: 'Error',
    });

    expect(await errorDePostgres(anular)).toBeUndefined();
    const borrar = enTransaccionSegura(contextoDe(e, e.usuarioA), (tx) =>
      tx.delete(documentosDeCartera).where(eq(documentosDeCartera.id, documento!.id)),
    );
    expect((await errorDePostgres(borrar))?.code).toBe('42501');
    expect((await errorDePostgres(cambiar(documento!.id, { total: '1.00' })))?.code).toBe('42501');
    expect((await errorDePostgres(cambiar(documento!.id, { clienteId: e.otroClienteId })))?.code).toBe('42501');
  });

  it('otra empresa de la cuenta no ve sus documentos', async () => {
    const [documento] = await insertarDocumento(e, documentoDeCartera(e));
    const desdeOtraEmpresa = enTransaccionSegura({ ...contextoDe(e, e.usuarioA), empresaId: e.otraEmpresaId }, (tx) =>
      tx.select().from(documentosDeCartera).where(eq(documentosDeCartera.id, documento!.id)),
    );

    expect(await desdeOtraEmpresa).toHaveLength(0);
  });
});

describe('las llaves entre ventas y cartera', () => {
  const ventaDelCliente = async (numero: number, clienteId: string | null = e.clienteId) =>
    (
      await insertarVenta(
        e,
        ventaDeControl(e, { numero, numeroImpreso: `CV-${String(numero).padStart(6, '0')}`, clienteId }),
      )
    )[0]!;
  const delControl = (ventaId: string, clienteId = e.clienteId) =>
    documentoDeCartera(e, {
      origen: 'venta_de_control',
      tipo: 'comprobante_interno',
      saldoAlInicio: null,
      ventaId,
      clienteId,
    });
  const asignarCargo = (ventaId: string, cargoId: string) =>
    enTransaccionSegura(contextoDe(e, e.usuarioA), (tx) =>
      tx.update(ventas).set({ cargoId }).where(eq(ventas.id, ventaId)),
    );

  it('el cargo de una venta de control es del cliente de la venta, y solo hay uno vigente por venta', async () => {
    const venta = await ventaDelCliente(701);

    expect(await errorDePostgres(insertarDocumento(e, delControl(venta.id)))).toBeUndefined();
    expect(await constraintDe(insertarDocumento(e, delControl(venta.id)))).toBe('documentos_venta_vigente_unico');
    const otraVenta = await ventaDelCliente(704);
    expect(await constraintDe(insertarDocumento(e, delControl(otraVenta.id, e.otroClienteId)))).toBe(
      'documentos_venta_fk',
    );
  });

  it('la venta apunta a un cargo de su mismo cliente y solo con cliente', async () => {
    const venta = await ventaDelCliente(702);
    const [cargo] = await insertarDocumento(e, documentoDeCartera(e));
    const [deOtro] = await insertarDocumento(e, documentoDeCartera(e, { clienteId: e.otroClienteId }));
    const sinCliente = await ventaDelCliente(703, null);

    expect(await errorDePostgres(asignarCargo(venta.id, cargo!.id))).toBeUndefined();
    expect(await constraintDe(asignarCargo(venta.id, deOtro!.id))).toBe('ventas_cargo_fk');
    expect(await constraintDe(asignarCargo(sinCliente.id, cargo!.id))).toBe('ventas_cargo_con_cliente');
  });
});
