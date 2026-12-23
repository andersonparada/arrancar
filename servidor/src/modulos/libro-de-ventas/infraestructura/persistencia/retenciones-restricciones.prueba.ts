/**
 * Prueba de integración contra PostgreSQL (base de pruebas): los `check`, los únicos, las llaves y la seguridad por
 * empresa de las retenciones recibidas y sus constancias (migración 0003).
 */
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { enTransaccionSegura } from '../../../core/compartido/pruebas/en-transaccion-segura.js';
import { constanciasRecibidas } from './constancias-recibidas.tablas.js';
import { documentos } from './documentos.tablas.js';
import {
  cerrarBase,
  clienteDeA,
  clienteDeB,
  cuentaA,
  documento,
  empresaA1,
  empresaA2,
  en,
  enA1,
  insertar,
  prepararBase,
  restriccionQueViola,
  usuarioId,
} from './documentos.soporte.js';
import { retencionesRecibidas } from './retenciones-recibidas.tablas.js';

beforeAll(prepararBase);
afterAll(cerrarBase);

const retencion = (documentoId: string | null, cambios: Partial<typeof retencionesRecibidas.$inferInsert> = {}) =>
  ({
    empresaId: empresaA1,
    documentoId,
    clienteId: clienteDeA,
    regla: 'iva_otro_agente',
    impuesto: 'iva',
    origen: 'calculada',
    base: '1200.00',
    porcentaje: '15.00',
    montoPropuesto: '180.00',
    monto: '180.00',
    montoAntesDeNotas: '180.00',
    periodoDeAplicacion: '2026-03-01',
    ...cambios,
  }) satisfies typeof retencionesRecibidas.$inferInsert;

const guardar = (valores: typeof retencionesRecibidas.$inferInsert, contexto = enA1()) =>
  enTransaccionSegura(contexto, (tx) => tx.insert(retencionesRecibidas).values(valores).returning());

const nuevoDocumento = async () => (await insertar(documento()))[0]!.id;

describe('retenciones: restricciones de forma', () => {
  it.each([
    ['regla desconocida', { regla: 'iva_inventada' as never }, 'retenciones_recibidas_regla_valida'],
    ['impuesto distinto al de la regla', { impuesto: 'isr' as const }, 'retenciones_recibidas_impuesto_de_la_regla'],
    ['tarjeta sin liquidación', { regla: 'iva_tarjeta' as const }, 'retenciones_recibidas_tarjeta_de_liquidacion'],
    ['origen desconocido', { origen: 'otro' as never }, 'retenciones_recibidas_origen_valido'],
    [
      'saldo inicial sin referencia',
      { origen: 'saldo_inicial' as const, fechaDeSaldoInicial: '2026-03-10' },
      'retenciones_recibidas_referencia_de_saldo_inicial',
    ],
    [
      'saldo inicial sin fecha',
      { origen: 'saldo_inicial' as const, referenciaDeSaldoInicial: 'A-1' },
      'retenciones_recibidas_fecha_de_saldo_inicial',
    ],
    [
      'fecha de saldo inicial en otro origen',
      { fechaDeSaldoInicial: '2026-03-10' },
      'retenciones_recibidas_fecha_de_saldo_inicial',
    ],
    [
      'saldo inicial antes del mes de su documento',
      { origen: 'saldo_inicial' as const, referenciaDeSaldoInicial: 'A-2', fechaDeSaldoInicial: '2026-04-30' },
      'retenciones_recibidas_saldo_inicial_no_antes',
    ],
    ['período que no es primer día', { periodoDeAplicacion: '2026-03-15' }, 'retenciones_recibidas_periodo_primer_dia'],
    ['descontada sin cobro', { descontadaEn: '2026-04-01' }, 'retenciones_recibidas_descontada_con_cobro'],
    [
      'base en cero',
      { base: '0.00', monto: '0.00', montoPropuesto: '0.00', montoAntesDeNotas: '0.00' },
      'retenciones_recibidas_base_positiva',
    ],
    ['monto mayor que la base', { monto: '1200.01', montoPropuesto: '1200.01' }, 'retenciones_recibidas_monto_rango'],
    ['monto distinto del propuesto sin motivo', { monto: '100.00' }, 'retenciones_recibidas_motivo_del_ajuste'],
    ['porcentaje de más de 100', { porcentaje: '100.01' }, 'retenciones_recibidas_porcentaje_rango'],
    [
      'anulada sin los datos de la anulación',
      { estado: 'anulada' as const },
      'retenciones_recibidas_anulacion_completa',
    ],
  ] as const)('rechaza %s', async (_caso, cambios, restriccion) => {
    expect(await restriccionQueViola(guardar(retencion(await nuevoDocumento(), cambios as never)))).toBe(restriccion);
  });

  it('sin documento solo cabe el saldo inicial (con su referencia) o la liquidación de tarjeta', async () => {
    const sinDocumento = await restriccionQueViola(guardar(retencion(null)));
    const saldo = guardar(
      retencion(null, {
        origen: 'saldo_inicial',
        referenciaDeSaldoInicial: 'A-100',
        fechaDeSaldoInicial: '2026-03-31',
      }),
    );
    const tarjeta = guardar(retencion(null, { origen: 'liquidacion_de_tarjeta', regla: 'iva_tarjeta' }));

    expect(sinDocumento).toBe('retenciones_recibidas_documento_o_cartera');
    await expect(saldo).resolves.toBeTruthy();
    await expect(tarjeta).resolves.toBeTruthy();
  });
});

describe('retenciones: únicos y llaves', () => {
  it('una vigente por documento y regla; la anulada deja volver a registrarla', async () => {
    const documentoId = await nuevoDocumento();
    const [primera] = await guardar(retencion(documentoId));

    expect(await restriccionQueViola(guardar(retencion(documentoId)))).toBe(
      'retenciones_recibidas_documento_regla_unico',
    );
    await enTransaccionSegura(enA1(), (tx) =>
      tx
        .update(retencionesRecibidas)
        .set({ estado: 'anulada', anuladoEn: new Date(), anuladoPor: usuarioId, motivoDeAnulacion: 'Error' })
        .where(eq(retencionesRecibidas.id, primera!.id)),
    );
    await expect(guardar(retencion(documentoId))).resolves.toBeTruthy();
    await expect(guardar(retencion(documentoId, { regla: 'iva_sector_publico' }))).resolves.toBeTruthy();
  });

  it('el cliente de otra cuenta y el documento de otra empresa no se pueden ligar', async () => {
    const documentoId = await nuevoDocumento();
    const deOtraEmpresa = (await insertar(documento({ empresaId: empresaA2 }), en(empresaA2, cuentaA)))[0]!.id;

    expect(await restriccionQueViola(guardar(retencion(documentoId, { clienteId: clienteDeB })))).toBe(
      'retenciones_recibidas_cliente_fk',
    );
    expect(await restriccionQueViola(guardar(retencion(deOtraEmpresa)))).toBe('retenciones_recibidas_documento_fk');
  });

  it('al borrar el documento se borran sus retenciones', async () => {
    const documentoId = await nuevoDocumento();
    await guardar(retencion(documentoId));

    await enTransaccionSegura(enA1(), (tx) => tx.delete(documentos).where(eq(documentos.id, documentoId)));
    const quedan = await enTransaccionSegura(enA1(), (tx) =>
      tx.select().from(retencionesRecibidas).where(eq(retencionesRecibidas.documentoId, documentoId)),
    );

    expect(quedan).toEqual([]);
  });

  it('cada empresa solo ve las suyas', async () => {
    const documentoId = await nuevoDocumento();
    const [propia] = await guardar(retencion(documentoId));

    const vistaDeA2 = await enTransaccionSegura(en(empresaA2, cuentaA), (tx) =>
      tx.select().from(retencionesRecibidas).where(eq(retencionesRecibidas.id, propia!.id)),
    );

    expect(vistaDeA2).toEqual([]);
  });
});

describe('retenciones: lo que la aplicación no puede cambiar', () => {
  it.each([
    ['la fecha del saldo inicial', () => ({ fechaDeSaldoInicial: '2026-01-01' })],
    // Función y no objeto: el cliente se crea en `beforeAll`.
    ['el cliente', () => ({ clienteId: clienteDeB })],
    ['la base', () => ({ base: '1.00' })],
  ] as const)('niega cambiar %s (42501)', async (_caso, cambios) => {
    const [propia] = await guardar(retencion(await nuevoDocumento()));
    const cambio = enTransaccionSegura(enA1(), (tx) =>
      tx.update(retencionesRecibidas).set(cambios()).where(eq(retencionesRecibidas.id, propia!.id)),
    );

    await expect(cambio).rejects.toMatchObject({ cause: { code: '42501' } });
  });
});

describe('constancias', () => {
  const constancia = (cambios: Partial<typeof constanciasRecibidas.$inferInsert> = {}) => ({
    empresaId: empresaA1,
    clienteId: clienteDeA,
    impuesto: 'iva' as const,
    numero: 'C-1',
    fecha: '2026-04-10',
    total: '180.00',
    ...cambios,
  });
  const guardarConstancia = (valores: typeof constanciasRecibidas.$inferInsert) =>
    enTransaccionSegura(enA1(), (tx) => tx.insert(constanciasRecibidas).values(valores).returning());

  it.each([
    ['impuesto desconocido', { impuesto: 'otro' as never }, 'constancias_recibidas_impuesto_valido'],
    ['número vacío', { numero: '' }, 'constancias_recibidas_numero_largo'],
    ['total en cero', { total: '0.00' }, 'constancias_recibidas_total_positivo'],
    [
      'anulada sin los datos de la anulación',
      { estado: 'anulada' as const },
      'constancias_recibidas_anulacion_completa',
    ],
  ] as const)('rechaza %s', async (_caso, cambios, restriccion) => {
    expect(await restriccionQueViola(guardarConstancia(constancia({ numero: 'X', ...cambios } as never)))).toBe(
      restriccion,
    );
  });

  it('rechaza el cliente de otra cuenta', async () => {
    const restriccion = await restriccionQueViola(
      guardarConstancia(constancia({ numero: 'AJENA', clienteId: clienteDeB })),
    );

    expect(restriccion).toBe('constancias_recibidas_cliente_fk');
  });

  it('el número no se repite para el mismo cliente e impuesto mientras esté vigente', async () => {
    const [primera] = await guardarConstancia(constancia({ numero: 'UNICA' }));

    expect(await restriccionQueViola(guardarConstancia(constancia({ numero: 'UNICA' })))).toBe(
      'constancias_recibidas_numero_unico',
    );
    await expect(guardarConstancia(constancia({ numero: 'UNICA', impuesto: 'isr' }))).resolves.toBeTruthy();
    await enTransaccionSegura(enA1(), (tx) =>
      tx
        .update(constanciasRecibidas)
        .set({ estado: 'anulada', anuladoEn: new Date(), anuladoPor: usuarioId, motivoDeAnulacion: 'Error' })
        .where(eq(constanciasRecibidas.id, primera!.id)),
    );
    await expect(guardarConstancia(constancia({ numero: 'UNICA' }))).resolves.toBeTruthy();
  });
});
