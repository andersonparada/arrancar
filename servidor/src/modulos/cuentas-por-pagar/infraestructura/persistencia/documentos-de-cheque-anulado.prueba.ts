/**
 * Prueba de integración contra PostgreSQL del origen nuevo de `cuentas_por_pagar.documentos` (AP-4a): el cargo de un
 * cheque de apertura anulado.
 */
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { grupoConexiones } from '../../../core/base-datos/conexion.js';
import { enTransaccionSegura } from '../../../core/compartido/pruebas/en-transaccion-segura.js';
import { cargoDeChequeAnulado, type NuevoDocumento } from './cheques-de-apertura-anulados.soporte.js';
import { documentos } from './documentos.tablas.js';
import { contextoDe, errorDePostgres, prepararEscenario, type Escenario } from './escenario.soporte.js';

let e: Escenario;
const contexto = () => contextoDe(e, e.empresaA1, e.cuentaA);
const crearCargo = (cambios: Partial<NuevoDocumento> = {}) => cargoDeChequeAnulado(e, contexto(), cambios);
const restriccionDeCargo = async (cambios: Partial<NuevoDocumento>) =>
  (await errorDePostgres(crearCargo(cambios)))?.constraint;

beforeAll(async () => {
  e = await prepararEscenario('cuentasporpagarcargoanulado');
});

afterAll(async () => {
  await grupoConexiones.end();
});

describe('el origen nuevo de documentos', () => {
  it('guarda el cargo de un cheque anulado sin documento del libro, con un nombre libre', async () => {
    const cargo = await crearCargo();

    expect(cargo).toMatchObject({ origen: 'cheque_de_apertura_anulado', documentoId: null, retenciones: '0.00' });
    expect(cargo.saldoAlInicio).toBeNull();
    expect(cargo.retencionesPorPracticar).toBeNull();
    expect(cargo.numero).toMatch(/^Cheque \d+ de apertura$/);
  });

  it('no lleva documento del libro ni retenciones, no es nota de crédito y su nombre no pasa de 50', async () => {
    expect(await restriccionDeCargo({ documentoId: crypto.randomUUID() })).toBe('documentos_origen_y_documento');
    expect(await restriccionDeCargo({ retenciones: '10' })).toBe('documentos_cheque_anulado_sin_retenciones');
    expect(await restriccionDeCargo({ tipo: 'nota_de_credito', vencimiento: null })).toBe(
      'documentos_cheque_anulado_es_cargo',
    );
    expect(await restriccionDeCargo({ numero: 'x'.repeat(51) })).toBe('documentos_numero_de_compra_valido');
    expect(await restriccionDeCargo({ numero: ' Cheque 1' })).toBe('documentos_numero_de_compra_valido');
  });

  it('no queda pendiente, pero sí se puede anular (deshacer la decisión)', async () => {
    const pendiente = { estado: 'pendiente' as const, registradoEn: null, registradoPor: null };
    expect(await restriccionDeCargo(pendiente)).toBe('documentos_saldo_inicial_completado');
    const cargo = await crearCargo();

    await enTransaccionSegura(contexto(), (tx) =>
      tx
        .update(documentos)
        .set({
          estado: 'anulado',
          anuladoEn: new Date(),
          anuladoPor: e.usuarioId,
          motivoDeAnulacion: 'Se deshizo',
          estabaAutorizado: false,
        })
        .where(eq(documentos.id, cargo.id)),
    );
  });

  it('el número libre es solo de este origen: un saldo inicial sigue en mayúsculas y sin espacios', async () => {
    const saldo = {
      origen: 'saldo_inicial' as const,
      numero: 'Con espacios',
      saldoAlInicio: '100',
      retencionesPorPracticar: '0',
    };

    expect(await restriccionDeCargo(saldo)).toBe('documentos_numero_de_compra_valido');
  });
});
