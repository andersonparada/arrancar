/**
 * Prueba de integración contra PostgreSQL: la migración de moneda de Cuentas por pagar (`diseno-multimoneda.md` §6.5),
 * lado de los documentos. Lo existente nace en quetzales; una moneda extranjera lleva tipo, fecha y equivalentes; las
 * llaves compuestas impiden mezclar monedas entre contraseña, documentos y notas.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { grupoConexiones } from '../../../core/base-datos/conexion.js';
import { enTransaccionSegura } from '../../../core/compartido/pruebas/en-transaccion-segura.js';
import { aplicacionesDeNotas } from './aplicaciones-de-notas.tablas.js';
import { errorDePostgres, prepararEscenario, type Escenario } from './escenario.soporte.js';
import { ayudantesDeMoneda, EN_DOLARES, restriccion } from './multimoneda.soporte.js';

let e: Escenario;
const { contexto, crearDocumento, crearEnDolares, crearContrasena, meterEnContrasena } = ayudantesDeMoneda(() => e);

beforeAll(async () => {
  e = await prepararEscenario('cuentasporpagarmultimoneda');
});

afterAll(async () => {
  await grupoConexiones.end();
});

describe('documentos con moneda', () => {
  it('lo que no dice moneda nace en quetzales, tipo 1 y con los equivalentes iguales a los montos', async () => {
    const fila = await crearDocumento({ retenciones: '12' });

    expect(fila).toMatchObject({
      moneda: 'GTQ',
      tipoDeCambio: '1.00000000',
      fechaDelTipoDeCambio: null,
      totalEnQuetzales: '112.00',
      retencionesEnQuetzales: '12.00',
    });
  });

  it('un documento en dólares guarda su tipo, su fecha y sus equivalentes', async () => {
    const fila = await crearEnDolares();

    expect(fila).toMatchObject({ moneda: 'USD', total: '112.00', totalEnQuetzales: '862.40' });
  });

  it('en quetzales no hay cambio: ni tipo distinto de 1 ni equivalentes distintos de los montos', async () => {
    expect(await restriccion(crearDocumento({ tipoDeCambio: '2' }))).toBe('documentos_quetzales_sin_cambio');
    expect(await restriccion(crearDocumento({ totalEnQuetzales: '200' }))).toBe('documentos_quetzales_sin_cambio');
  });

  it('en otra moneda la fecha del tipo es obligatoria, y los equivalentes no se suponen', async () => {
    const sinFecha = { ...EN_DOLARES, fechaDelTipoDeCambio: null };
    const sinEquivalentes = { ...EN_DOLARES, totalEnQuetzales: undefined, retencionesEnQuetzales: undefined };

    expect(await restriccion(crearDocumento(sinFecha))).toBe('documentos_extranjera_con_fecha_de_tipo');
    expect((await errorDePostgres(crearDocumento(sinEquivalentes)))?.code).toBe('23502');
  });

  it('el tipo es positivo y la moneda existe', async () => {
    const sinTipo = { ...EN_DOLARES, tipoDeCambio: '0' };

    expect(await restriccion(crearDocumento(sinTipo))).toBe('documentos_tipo_de_cambio_positivo');
    expect(await restriccion(crearDocumento({ ...EN_DOLARES, moneda: 'ZZZ' }))).toBe(
      'documentos_moneda_monedas_codigo_fk',
    );
  });
});

describe('contraseñas de una moneda', () => {
  it('una contraseña en dólares recibe documentos en dólares', async () => {
    const contrasena = await crearContrasena('USD');
    const documento = await crearEnDolares();

    await expect(meterEnContrasena(contrasena.id, documento.id, 'USD')).resolves.toBeDefined();
  });

  it('la base impide meter un documento de otra moneda', async () => {
    const enQuetzales = await crearContrasena();
    const enDolares = await crearContrasena('USD');
    const factura = await crearDocumento();
    const facturaEnDolares = await crearEnDolares();

    expect(await restriccion(meterEnContrasena(enDolares.id, factura.id, 'USD'))).toBe(
      'contrasena_documentos_documento_fk',
    );
    expect(await restriccion(meterEnContrasena(enQuetzales.id, facturaEnDolares.id, 'GTQ'))).toBe(
      'contrasena_documentos_documento_fk',
    );
    expect(await restriccion(meterEnContrasena(enQuetzales.id, facturaEnDolares.id, 'USD'))).toBe(
      'contrasena_documentos_contrasena_fk',
    );
  });
});

describe('notas de la misma moneda', () => {
  const aplicar = (partes: { notaId: string; cargoId: string; moneda: string }, extra: Record<string, unknown> = {}) =>
    enTransaccionSegura(contexto(), (tx) =>
      tx.insert(aplicacionesDeNotas).values({
        empresaId: e.empresaA1,
        proveedorId: e.proveedorA,
        monto: '10',
        fecha: '2026-03-10',
        ...partes,
        ...extra,
      } as typeof aplicacionesDeNotas.$inferInsert),
    );

  it('aplica una nota en dólares a un cargo en dólares y rechaza mezclar monedas', async () => {
    const nota = await crearEnDolares();
    const cargo = await crearEnDolares();
    const cargoEnQuetzales = await crearDocumento();
    const notaEnQuetzales = await crearDocumento();
    const equivalente = { tipoDeCambio: '7.7', montoEnQuetzales: '77' };
    const enDolares = (notaId: string, cargoId: string) => ({ notaId, cargoId, moneda: 'USD' });

    await expect(aplicar(enDolares(nota.id, cargo.id), equivalente)).resolves.toBeDefined();
    expect(await restriccion(aplicar(enDolares(nota.id, cargoEnQuetzales.id), equivalente))).toBe(
      'aplicaciones_cargo_fk',
    );
    expect(await restriccion(aplicar(enDolares(notaEnQuetzales.id, cargo.id), equivalente))).toBe(
      'aplicaciones_nota_fk',
    );
  });

  it('en quetzales, la aplicación no admite tipo ni equivalente distintos', async () => {
    const nota = await crearDocumento();
    const cargo = await crearDocumento();
    const partes = { notaId: nota.id, cargoId: cargo.id, moneda: 'GTQ' };

    expect(await restriccion(aplicar(partes, { montoEnQuetzales: '99' }))).toBe(
      'aplicaciones_de_notas_quetzales_sin_cambio',
    );
  });
});
