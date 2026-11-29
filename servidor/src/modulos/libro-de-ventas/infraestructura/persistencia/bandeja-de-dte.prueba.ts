/**
 * Prueba de integración contra PostgreSQL (base de pruebas): los `check`, las llaves y el aislamiento de la bandeja de
 * DTE emitidos (migración 0004), y la función que dice si otra empresa de la cuenta ya tiene la autorización.
 */
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { enTransaccionSegura } from '../../../core/compartido/pruebas/en-transaccion-segura.js';
import { dteEmitidos } from './dte-emitidos.tablas.js';
import {
  cerrarBase,
  cuentaA,
  cuentaB,
  documento,
  empresaA1,
  empresaA2,
  empresaB,
  en,
  enA1,
  insertar,
  prepararBase,
  restriccionQueViola,
} from './documentos.soporte.js';
import { lotesDeDte } from './lotes-de-dte.tablas.js';

beforeAll(prepararBase);
afterAll(cerrarBase);

type Contexto = ReturnType<typeof en>;
const lote = (empresaId: string, cambios: Partial<typeof lotesDeDte.$inferInsert> = {}) => ({
  empresaId,
  formato: 'xls' as const,
  nombreDelArchivo: 'emitidos.xls',
  sha256: 'a'.repeat(64),
  tamanoEnBytes: 100,
  versionDelMapa: '1',
  filasLeidas: 1,
  filasNuevas: 1,
  filasActualizadas: 0,
  filasSinCambio: 0,
  filasRechazadas: 0,
  anuladasEnLaSat: 0,
  ...cambios,
});

async function sembrarLote(contexto: Contexto): Promise<string> {
  const [fila] = await enTransaccionSegura(contexto, (tx) =>
    tx.insert(lotesDeDte).values(lote(contexto.empresaId)).returning(),
  );
  return fila!.id;
}

let consecutivo = 0;
const fila = (loteId: string, empresaId: string, cambios: Partial<typeof dteEmitidos.$inferInsert> = {}) => {
  consecutivo += 1;
  return {
    empresaId,
    autorizacionFel: crypto.randomUUID(),
    tipoDte: 'FACT' as const,
    serie: 'A',
    numero: String(consecutivo),
    fechaEmision: '2026-03-15',
    nitEmisor: '12345679',
    tipoDeIdentificacion: 'nit' as const,
    nitReceptor: '576937K',
    nombreReceptor: 'Cliente',
    total: '112.00',
    iva: '12.00',
    filaOriginal: {},
    estadoSat: 'vigente' as const,
    loteId,
    primerLoteId: loteId,
    ...cambios,
  };
};
const insertarFila = (valores: typeof dteEmitidos.$inferInsert, contexto: Contexto = enA1()) =>
  enTransaccionSegura(contexto, (tx) => tx.insert(dteEmitidos).values(valores).returning());

let loteA1: string;
let loteA2: string;

beforeAll(async () => {
  loteA1 = await sembrarLote(enA1());
  loteA2 = await sembrarLote(en(empresaA2, cuentaA));
});

describe('lotes_de_dte', () => {
  it.each([
    ['filas que no suman lo leído', { filasLeidas: 5 }, 'lotes_de_dte_filas_cuadran'],
    ['formato desconocido', { formato: 'pdf' as never }, 'lotes_de_dte_formato_valido'],
    ['huella que no es sha256', { sha256: 'xyz'.padEnd(64, 'x') }, 'lotes_de_dte_sha256_valido'],
    ['rango de emisión incompleto', { emisionDesde: '2026-03-01' }, 'lotes_de_dte_emision_ordenada'],
  ] as const)('rechaza %s', async (_caso, cambios, restriccion) => {
    const operacion = enTransaccionSegura(enA1(), (tx) =>
      tx.insert(lotesDeDte).values(lote(empresaA1, cambios as never)),
    );

    expect(await restriccionQueViola(operacion)).toBe(restriccion);
  });
});

describe('dte_emitidos: restricciones', () => {
  it.each([
    ['tipo de DTE desconocido', { tipoDte: 'XXXX' as never }, 'dte_emitidos_tipo_dte_valido'],
    ['serie con espacios', { serie: 'A B' }, 'dte_emitidos_serie_valida'],
    ['NIT del emisor mal escrito', { nitEmisor: 'abc' }, 'dte_emitidos_nit_emisor_valido'],
    ['consumidor final con otro NIT', { tipoDeIdentificacion: 'cf' as const }, 'dte_emitidos_cf_con_nit_cf'],
    ['total en cero', { total: '0.00', iva: '0.00' }, 'dte_emitidos_total_positivo'],
    ['impuestos que pasan del total', { iva: '113.00' }, 'dte_emitidos_otros_impuestos_cuadran'],
    ['moneda que no es quetzales', { moneda: 'USD' }, 'dte_emitidos_moneda_en_quetzales'],
    ['anulado sin fecha', { estadoSat: 'anulado' as const }, 'dte_emitidos_anulado_con_fecha'],
    ['registrado sin documento', { estado: 'registrado' as const }, 'dte_emitidos_registrado_con_documento'],
    ['descartado sin motivo', { estado: 'descartado' as const }, 'dte_emitidos_descarte_completo'],
    ['bloqueado sin motivo', { estado: 'bloqueado' as const }, 'dte_emitidos_bloqueo_con_motivo'],
    [
      'motivo de bloqueo desconocido',
      { estado: 'bloqueado' as const, motivoDeBloqueo: 'otro' as never },
      'dte_emitidos_motivo_de_bloqueo_valido',
    ],
    ['destino desconocido', { destino: 'caja' as never }, 'dte_emitidos_destino_valido'],
    ['clase fiscal desconocida', { claseFiscal: 'rara' as never }, 'dte_emitidos_clase_fiscal_valida'],
  ] as const)('rechaza %s', async (_caso, cambios, restriccion) => {
    expect(await restriccionQueViola(insertarFila(fila(loteA1, empresaA1, cambios as never)))).toBe(restriccion);
  });

  it('una factura no lleva factura afectada, y el lote debe ser de la misma empresa', async () => {
    const [factura] = await insertar(documento());
    const conAfectada = fila(loteA1, empresaA1, { documentoAfectadoId: factura!.id });

    expect(await restriccionQueViola(insertarFila(conAfectada))).toBe('dte_emitidos_nota_con_factura');
    expect(await restriccionQueViola(insertarFila(fila(loteA2, empresaA1)))).toBe('dte_emitidos_lote_fk');
  });

  it('la autorización no se repite en la empresa, pero otra empresa puede tenerla', async () => {
    const base = fila(loteA1, empresaA1);
    await insertarFila(base);

    const repetida = insertarFila(fila(loteA1, empresaA1, { autorizacionFel: base.autorizacionFel }));
    expect(await restriccionQueViola(repetida)).toBe('dte_emitidos_autorizacion_unica');
    await expect(
      insertarFila(fila(loteA2, empresaA2, { autorizacionFel: base.autorizacionFel }), en(empresaA2, cuentaA)),
    ).resolves.toBeDefined();
  });

  it('un documento solo lo registra una fila', async () => {
    const [doc] = await insertar(documento());
    await insertarFila(fila(loteA1, empresaA1, { estado: 'registrado', documentoId: doc!.id }));

    const otra = insertarFila(fila(loteA1, empresaA1, { estado: 'registrado', documentoId: doc!.id }));

    expect(await restriccionQueViola(otra)).toBe('dte_emitidos_documento_unico');
  });

  it('cada empresa ve solo sus filas', async () => {
    const [propia] = await insertarFila(fila(loteA1, empresaA1));

    const desdeA2 = await enTransaccionSegura(en(empresaA2, cuentaA), (tx) => tx.select().from(dteEmitidos));
    const desdeA1 = await enTransaccionSegura(enA1(), (tx) => tx.select().from(dteEmitidos));

    expect(desdeA2.map((f) => f.id)).not.toContain(propia!.id);
    expect(desdeA1.map((f) => f.id)).toContain(propia!.id);
  });
});

describe('documentos: origen bandeja_sat', () => {
  it('el origen y la fila de la bandeja van juntos, la fila debe ser de la empresa y no se usa en dos vigentes', async () => {
    const [propia] = await insertarFila(fila(loteA1, empresaA1));
    const [ajena] = await insertarFila(fila(loteA2, empresaA2), en(empresaA2, cuentaA));

    expect(await restriccionQueViola(insertar(documento({ origen: 'bandeja_sat' })))).toBe(
      'documentos_bandeja_con_fila',
    );
    expect(await restriccionQueViola(insertar(documento({ dteEmitidoId: propia!.id })))).toBe(
      'documentos_bandeja_con_fila',
    );
    expect(await restriccionQueViola(insertar(documento({ origen: 'bandeja_sat', dteEmitidoId: ajena!.id })))).toBe(
      'documentos_dte_emitido_fk',
    );

    await insertar(documento({ origen: 'bandeja_sat', dteEmitidoId: propia!.id }));
    const segundo = insertar(documento({ origen: 'bandeja_sat', dteEmitidoId: propia!.id }));
    expect(await restriccionQueViola(segundo)).toBe('documentos_dte_emitido_unico');
  });
});

describe('autorizacion_registrada_fuera', () => {
  const preguntar = async (contexto: Contexto, autorizacion: string): Promise<boolean> => {
    const resultado = await enTransaccionSegura(contexto, (tx) =>
      tx.execute<{ r: boolean }>(sql`select libro_de_ventas.autorizacion_registrada_fuera(${autorizacion}::uuid) as r`),
    );
    return resultado.rows[0]!.r;
  };

  it('dice sí solo si OTRA empresa de la misma cuenta ocupa la autorización, y nunca revela otras cuentas', async () => {
    const autorizacion = crypto.randomUUID();
    await insertar(
      documento({ empresaId: empresaA2, tipoDte: 'FACT', autorizacionFel: autorizacion }),
      en(empresaA2, cuentaA),
    );

    expect(await preguntar(enA1(), autorizacion)).toBe(true);
    expect(await preguntar(en(empresaA2, cuentaA), autorizacion)).toBe(false);
    expect(await preguntar(en(empresaB, cuentaB), autorizacion)).toBe(false);
    expect(await preguntar(enA1(), crypto.randomUUID())).toBe(false);
  });
});
