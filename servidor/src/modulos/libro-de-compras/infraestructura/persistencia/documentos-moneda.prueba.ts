/** Prueba de integración contra PostgreSQL: la moneda del documento (migración multimoneda). */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { grupoConexiones } from '../../../core/base-datos/conexion.js';
import {
  contextoDe,
  documentoValido,
  errorDePostgres,
  insertarDocumento,
  prepararEscenario,
  type Escenario,
} from './documentos.soporte.js';

let e: Escenario;

const crear = (cambios: Record<string, unknown> = {}) =>
  insertarDocumento(documentoValido(e, cambios), contextoDe(e, e.empresaA1, e.cuentaA));
const restriccionDe = async (cambios: Record<string, unknown>) => (await errorDePostgres(crear(cambios)))?.constraint;

const enDolares = (cambios: Record<string, unknown> = {}) => ({
  moneda: 'USD',
  tipoDeCambio: '7.64489',
  fechaDelTipoDeCambio: '2026-03-10',
  totalEnMoneda: '14.65',
  ...cambios,
});

beforeAll(async () => {
  e = await prepararEscenario('documentosmoneda');
});

afterAll(async () => {
  await grupoConexiones.end();
});

describe('documentos: moneda', () => {
  it('en quetzales es el predeterminado, con tipo 1 y sin fecha de tipo', async () => {
    await expect(crear()).resolves.toBeTruthy();
  });

  it('en quetzales el total en moneda debe igualar al total', async () => {
    expect(await restriccionDe({ totalEnMoneda: '100' })).toBe('documentos_quetzales_sin_cambio');
  });

  it('una factura en dólares guarda su total en la moneda y los fiscales en quetzales', async () => {
    await expect(crear(enDolares())).resolves.toBeTruthy();
  });

  it('en otra moneda exige la fecha del tipo de cambio', async () => {
    expect(await restriccionDe(enDolares({ fechaDelTipoDeCambio: null }))).toBe('documentos_extranjera_con_tipo');
  });

  it('el total en moneda es positivo', async () => {
    expect(await restriccionDe(enDolares({ totalEnMoneda: '0' }))).toBe('documentos_total_en_moneda_positivo');
  });
});
