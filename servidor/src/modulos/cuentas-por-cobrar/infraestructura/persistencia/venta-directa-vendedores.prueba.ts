/**
 * Prueba de integración (§24.8-M, `seguridad` 2026-12-23): los pagos y las líneas de la venta directa siguen a su venta,
 * con dos vendedores, y nadie firma un renglón de dinero por otro.
 */
import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { grupoConexiones } from '../../../core/base-datos/conexion.js';
import { enTransaccionSegura } from '../../../core/compartido/pruebas/en-transaccion-segura.js';
import { lineasDeVenta } from './lineas-de-venta.tablas.js';
import { pagosDeVenta } from './pagos-de-venta.tablas.js';
import { retencionesDeVenta } from './retenciones-de-venta.tablas.js';
import { productos } from './productos.tablas.js';
import type { ventas } from './ventas.tablas.js';
import {
  armarEscenario,
  contextoDe,
  errorDePostgres,
  insertarRetencionRecibida,
  insertarVenta,
  limpiarEscenario,
  ventaDeControl,
  type Escenario,
} from './escenario.soporte.js';

let e: Escenario;
let productoId: string;

beforeAll(async () => {
  e = await armarEscenario('dosvendedores');
  [{ id: productoId }] = (await enTransaccionSegura(contextoDe(e, e.usuarioA), (tx) =>
    tx
      .insert(productos)
      .values({ empresaId: e.empresaId, nombre: 'Servicio', tipo: 'servicio', descarga: 'ninguna', precio: '50' })
      .returning({ id: productos.id }),
  )) as [{ id: string }];
});

afterAll(async () => {
  await limpiarEscenario(e);
  await grupoConexiones.end();
});

const enLaDirecta = (cambios: Partial<typeof ventas.$inferInsert> = {}) =>
  ventaDeControl(e, {
    cajaId: e.cajaDirectaId,
    claseDeCaja: 'directa',
    turnoId: null,
    numero: 50,
    numeroImpreso: 'CV-000050',
    ...cambios,
  });

const TODAS_LAS_CAJAS = ['cuentas-por-cobrar.cajas'];

const cobrarEn = (
  ventaId: string,
  contexto: ReturnType<typeof contextoDe>,
  cambios: Partial<typeof pagosDeVenta.$inferInsert> = {},
) =>
  enTransaccionSegura(contexto, (tx) =>
    tx
      .insert(pagosDeVenta)
      .values({
        empresaId: e.empresaId,
        ventaId,
        cajaId: e.cajaDirectaId,
        claseDeCaja: 'directa',
        medioId: e.medioId,
        monto: '50.00',
        ...cambios,
      })
      .returning(),
  );

const anularPagosDe = (ventaId: string, usuarioId: string) =>
  enTransaccionSegura(contextoDe(e, usuarioId), (tx) =>
    tx
      .update(pagosDeVenta)
      .set({ vigente: false, devueltoCon: 'efectivo' })
      .where(eq(pagosDeVenta.ventaId, ventaId))
      .returning(),
  );

describe('pagos de la venta directa, con dos vendedores', () => {
  it('quien vendió ve y anula el pago que cobró otra persona; quien no ve la venta, ni con su propio pago', async () => {
    const [venta] = await insertarVenta(e, enLaDirecta({ numero: 54, numeroImpreso: 'CV-000054' }));
    await cobrarEn(venta!.id, contextoDe(e, e.usuarioB, TODAS_LAS_CAJAS)); // lo cobró B mientras tenía todas las cajas
    expect((await errorDePostgres(cobrarEn(venta!.id, contextoDe(e, e.usuarioB))))?.code).toBe('42501');
    expect(await anularPagosDe(venta!.id, e.usuarioB)).toHaveLength(0);
    expect(await anularPagosDe(venta!.id, e.usuarioA)).toHaveLength(1);
  });

  it('un pago de una caja con turno no puede decir que es de la directa', async () => {
    const [venta] = await insertarVenta(e, ventaDeControl(e, { numero: 55, numeroImpreso: 'CV-000055' }));
    const conTurno = await errorDePostgres(cobrarEn(venta!.id, contextoDe(e, e.usuarioA), { cajaId: e.cajaId }));
    const enLaCajaDirecta = await errorDePostgres(cobrarEn(venta!.id, contextoDe(e, e.usuarioA, TODAS_LAS_CAJAS)));
    expect(conTurno?.constraint).toBe('pagos_de_venta_caja_fk');
    expect(enLaCajaDirecta?.constraint).toBe('pagos_de_venta_venta_fk');
  });
});

describe('líneas de la venta directa, con dos vendedores', () => {
  it('nadie agrega una línea a la venta directa de otro vendedor', async () => {
    const [venta] = await insertarVenta(e, enLaDirecta({ numero: 56, numeroImpreso: 'CV-000056' }));
    const intrusa = enTransaccionSegura(contextoDe(e, e.usuarioB), (tx) =>
      tx.insert(lineasDeVenta).values({
        empresaId: e.empresaId,
        ventaId: venta!.id,
        cajaId: e.cajaDirectaId,
        orden: 1,
        productoId,
        descripcion: 'Servicio',
        tipo: 'servicio',
        descarga: 'ninguna',
        cantidad: '2',
        precioUnitario: '50.00',
        total: '100.00',
        claseFiscal: 'gravada',
        estadoDeDescarga: 'no_aplica',
      }),
    );
    expect((await errorDePostgres(intrusa))?.code).toBe('42501');
  });
});

describe('firma propia de los renglones de dinero', () => {
  it('nadie registra un pago a nombre de otra persona', async () => {
    const [venta] = await insertarVenta(e, enLaDirecta({ numero: 57, numeroImpreso: 'CV-000057' }));

    const ajeno = cobrarEn(venta!.id, contextoDe(e, e.usuarioA), { creadoPor: e.usuarioB });

    expect((await errorDePostgres(ajeno))?.code).toBe('42501');
  });
});

const laOtraEmpresa = () => ({
  ...contextoDe(e, e.usuarioA, TODAS_LAS_CAJAS),
  empresaId: e.otraEmpresaId,
});

describe('retenciones de la venta directa de A, registrada por B', () => {
  let ventaId: string;
  const retencion = async () => ({
    empresaId: e.empresaId,
    ventaId,
    cajaId: e.cajaDirectaId,
    claseDeCaja: 'directa' as const,
    retencionRecibidaId: await insertarRetencionRecibida(e),
    monto: '12.00',
  });
  const agregar = async (contexto: ReturnType<typeof contextoDe>, cambios: Record<string, unknown> = {}) => {
    const nueva = { ...(await retencion()), ...cambios };
    return enTransaccionSegura(contexto, (tx) => tx.insert(retencionesDeVenta).values(nueva));
  };
  const ver = async (contexto: ReturnType<typeof contextoDe>) =>
    (
      await enTransaccionSegura(contexto, (tx) =>
        tx.select().from(retencionesDeVenta).where(eq(retencionesDeVenta.ventaId, ventaId)),
      )
    ).length;
  const cambiar = async (contexto: ReturnType<typeof contextoDe>, vigente: boolean) =>
    (
      await enTransaccionSegura(contexto, (tx) =>
        tx.update(retencionesDeVenta).set({ vigente }).where(eq(retencionesDeVenta.ventaId, ventaId)).returning(),
      )
    ).length;

  beforeAll(async () => {
    const [venta] = await insertarVenta(e, enLaDirecta({ numero: 58, numeroImpreso: 'CV-000058' }));
    ventaId = venta!.id;
    // B la registró mientras veía todas las cajas.
    await agregar(contextoDe(e, e.usuarioB, TODAS_LAS_CAJAS));
  });

  it('A, que vendió, la ve, la cambia y agrega a su nombre', async () => {
    const deA = contextoDe(e, e.usuarioA);

    expect(await ver(deA)).toBe(1);
    expect(await cambiar(deA, false)).toBe(1);
    expect(await errorDePostgres(agregar(deA))).toBeUndefined();
    expect((await errorDePostgres(agregar(deA, { creadoPor: e.usuarioB })))?.code).toBe('42501');
  });

  it.each([
    ['B, ya sin la caja directa', () => contextoDe(e, e.usuarioB)],
    ['un tercer vendedor', () => contextoDe(e, randomUUID())],
    ['otra empresa, aunque vea todas sus cajas', laOtraEmpresa],
  ])('%s no la ve, ni la cambia, ni agrega', async (_quien, contexto) => {
    expect(await ver(contexto())).toBe(0);
    expect(await cambiar(contexto(), false)).toBe(0);
    expect((await errorDePostgres(agregar(contexto())))?.code).toBe('42501');
  });

  it('otra empresa tampoco ve, anula ni agrega pagos', async () => {
    await cobrarEn(ventaId, contextoDe(e, e.usuarioA));
    const vistos = await enTransaccionSegura(laOtraEmpresa(), (tx) =>
      tx.select().from(pagosDeVenta).where(eq(pagosDeVenta.ventaId, ventaId)),
    );
    const anulados = await enTransaccionSegura(laOtraEmpresa(), (tx) =>
      tx
        .update(pagosDeVenta)
        .set({ vigente: false, devueltoCon: 'efectivo' })
        .where(eq(pagosDeVenta.ventaId, ventaId))
        .returning(),
    );

    expect([vistos, anulados]).toEqual([[], []]);
    expect((await errorDePostgres(cobrarEn(ventaId, laOtraEmpresa())))?.code).toBe('42501');
  });
});
