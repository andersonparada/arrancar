/**
 * Prueba de integración contra PostgreSQL: la migración de moneda de Cuentas por pagar (`diseno-multimoneda.md` §6.5),
 * lado de los pagos y los reintegros: monedas del pago y de sus cargos, líneas de la misma moneda que el cargo y el pago.
 */
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { grupoConexiones } from '../../../core/base-datos/conexion.js';
import { enTransaccionSegura } from '../../../core/compartido/pruebas/en-transaccion-segura.js';
import { aplicacionesDePagos } from './aplicaciones-de-pagos.tablas.js';
import { aplicacionesDeReintegros } from './aplicaciones-de-reintegros.tablas.js';
import { errorDePostgres, prepararEscenario, type Escenario } from './escenario.soporte.js';
import { prepararBancos } from './movimientos-de-bancos.soporte.js';
import { ayudantesDeMoneda, restriccion } from './multimoneda.soporte.js';
import { pagos } from './pagos.tablas.js';
import { reintegros } from './reintegros.tablas.js';

let e: Escenario;
let nuevoMovimiento: () => Promise<string>;
const { contexto, crearDocumento, crearEnDolares, crearContrasena, meterEnContrasena, siguiente } = ayudantesDeMoneda(
  () => e,
);

beforeAll(async () => {
  e = await prepararEscenario('cuentasporpagarmonedapagos');
  nuevoMovimiento = await prepararBancos(contexto());
});

afterAll(async () => {
  await grupoConexiones.end();
});

describe('pagos con moneda', () => {
  const crearPago = async (cambios: Record<string, unknown> = {}) => {
    const [fila] = await enTransaccionSegura(contexto(), async (tx) =>
      tx
        .insert(pagos)
        .values({
          empresaId: e.empresaA1,
          proveedorId: e.proveedorA,
          numero: siguiente(),
          forma: 'cheque',
          fecha: '2026-03-15',
          monto: '100',
          movimientoId: await nuevoMovimiento(),
          ...cambios,
        } as typeof pagos.$inferInsert)
        .returning(),
    );
    return fila!;
  };

  it('un pago en quetzales se rellena solo; uno cruzado guarda lo acordado y lo oficial', async () => {
    const enQuetzales = await crearPago();
    const cruzado = await crearPago({
      monedaDeLosCargos: 'USD',
      tipoDeCambio: '7.75',
      tipoDeReferencia: '7.70',
      montoEnQuetzales: '775',
    });

    expect(enQuetzales).toMatchObject({ moneda: 'GTQ', monedaDeLosCargos: 'GTQ', montoEnQuetzales: '100.00' });
    expect(cruzado).toMatchObject({ moneda: 'GTQ', monedaDeLosCargos: 'USD', tipoDeReferencia: '7.70000000' });
  });

  it('en quetzales no hay cambio, y solo cheque, nota de débito y tarjeta cruzan monedas', async () => {
    const nota = { monedaDeLosCargos: 'USD', forma: 'nota_ligada', movimientoId: null, montoEnQuetzales: '775' };

    expect(await restriccion(crearPago({ tipoDeCambio: '2' }))).toBe('pagos_quetzales_sin_cambio');
    expect(await restriccion(crearPago(nota))).toBe('pagos_monedas_cruzadas_solo_con_movimiento');
    const tarjeta = await crearPago({ monedaDeLosCargos: 'USD', forma: 'tarjeta', montoEnQuetzales: '775' });
    expect(tarjeta).toMatchObject({ forma: 'tarjeta', monedaDeLosCargos: 'USD' });
  });

  it('el efectivo es siempre en quetzales', async () => {
    const enDolares = { forma: 'efectivo', movimientoId: null, moneda: 'USD', monedaDeLosCargos: 'USD' };

    expect(await restriccion(crearPago({ ...enDolares, montoEnQuetzales: '770', tipoDeCambio: '7.7' }))).toBe(
      'pagos_efectivo_en_quetzales',
    );
  });

  it('las líneas del pago son de la moneda de sus cargos', async () => {
    const cargoEnDolares = await crearEnDolares();
    const contrasena = await crearContrasena('USD');
    await meterEnContrasena(contrasena.id, cargoEnDolares.id, 'USD');
    const pago = await crearPago();
    const linea = (moneda: string, extra: Record<string, unknown> = {}) =>
      enTransaccionSegura(contexto(), (tx) =>
        tx.insert(aplicacionesDePagos).values({
          empresaId: e.empresaA1,
          proveedorId: e.proveedorA,
          pagoId: pago.id,
          contrasenaId: contrasena.id,
          cargoId: cargoEnDolares.id,
          monto: '100',
          moneda,
          ...extra,
        } as typeof aplicacionesDePagos.$inferInsert),
      );
    const convertidos = { montoPagado: '100', montoEnQuetzales: '100' };

    expect(await restriccion(linea('USD', convertidos))).toBe('aplicaciones_de_pagos_pago_fk');
    expect((await errorDePostgres(linea('USD')))?.code).toBe('23502');
    expect(await restriccion(linea('GTQ'))).toBe('aplicaciones_de_pagos_cargo_fk');
    const pagoEnDolares = await crearPago({ monedaDeLosCargos: 'USD', tipoDeCambio: '7.7', montoEnQuetzales: '770' });
    await expect(linea('USD', { ...convertidos, pagoId: pagoEnDolares.id })).resolves.toBeDefined();
  });

  it('la línea de un pago en quetzales se rellena con su monto', async () => {
    const cargo = await crearDocumento();
    const contrasena = await crearContrasena();
    await meterEnContrasena(contrasena.id, cargo.id);
    const pago = await crearPago();
    await enTransaccionSegura(contexto(), (tx) =>
      tx.insert(aplicacionesDePagos).values({
        empresaId: e.empresaA1,
        proveedorId: e.proveedorA,
        pagoId: pago.id,
        contrasenaId: contrasena.id,
        cargoId: cargo.id,
        monto: '100',
      } as typeof aplicacionesDePagos.$inferInsert),
    );

    const [fila] = await enTransaccionSegura(contexto(), (tx) =>
      tx.select().from(aplicacionesDePagos).where(eq(aplicacionesDePagos.pagoId, pago.id)),
    );
    expect(fila).toMatchObject({ moneda: 'GTQ', montoPagado: '100.00', montoEnQuetzales: '100.00' });
  });
});

describe('reintegros con moneda', () => {
  const crearReintegro = async (cambios: Record<string, unknown> = {}) => {
    const [fila] = await enTransaccionSegura(contexto(), (tx) =>
      tx
        .insert(reintegros)
        .values({
          empresaId: e.empresaA1,
          proveedorId: e.proveedorA,
          numero: siguiente(),
          forma: 'efectivo',
          fecha: '2026-03-15',
          monto: '10',
          referencia: 'Recibo 1',
          ...cambios,
        } as typeof reintegros.$inferInsert)
        .returning(),
    );
    return fila!;
  };

  it('el reintegro en quetzales se rellena; en dólares lleva su tipo y equivalente', async () => {
    const enQuetzales = await crearReintegro();
    const enDolares = await crearReintegro({ moneda: 'USD', tipoDeCambio: '7.7', montoEnQuetzales: '77' });

    expect(enQuetzales).toMatchObject({ moneda: 'GTQ', montoEnQuetzales: '10.00' });
    expect(enDolares).toMatchObject({ moneda: 'USD', montoEnQuetzales: '77.00' });
    expect(await restriccion(crearReintegro({ tipoDeCambio: '2' }))).toBe('reintegros_quetzales_sin_cambio');
  });

  it('la línea del reintegro es de la moneda de su nota', async () => {
    const nota = await crearEnDolares();
    const reintegro = await crearReintegro({ moneda: 'USD', tipoDeCambio: '7.7', montoEnQuetzales: '77' });
    const aplicar = (moneda: string) =>
      enTransaccionSegura(contexto(), (tx) =>
        tx.insert(aplicacionesDeReintegros).values({
          empresaId: e.empresaA1,
          proveedorId: e.proveedorA,
          reintegroId: reintegro.id,
          notaId: nota.id,
          monto: '10',
          moneda,
        }),
      );

    expect(await restriccion(aplicar('GTQ'))).toBe('aplicaciones_de_reintegros_nota_fk');
    await expect(aplicar('USD')).resolves.toBeDefined();
  });
});
