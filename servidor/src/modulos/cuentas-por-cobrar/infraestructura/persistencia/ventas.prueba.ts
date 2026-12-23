/**
 * Prueba de integración contra PostgreSQL: los checks, los únicos y las llaves de `ventas`, sus líneas y sus pagos, y la
 * seguridad por caja, con las ventas de la caja directa que cada vendedor ve solo si son suyas.
 */
import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { grupoConexiones } from '../../../core/base-datos/conexion.js';
import { enTransaccionSegura } from '../../../core/compartido/pruebas/en-transaccion-segura.js';
import { lineasDeVenta } from './lineas-de-venta.tablas.js';
import { pagosDeVenta } from './pagos-de-venta.tablas.js';
import { productos } from './productos.tablas.js';
import { ventas } from './ventas.tablas.js';
import {
  armarEscenario,
  contextoDe,
  errorDePostgres,
  insertarVenta,
  limpiarEscenario,
  ventaDeControl,
  type Escenario,
} from './escenario.soporte.js';

let e: Escenario;
let productoId: string;

beforeAll(async () => {
  e = await armarEscenario('ventasprueba');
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

describe('una venta de control', () => {
  it('se guarda y conserva su número impreso', async () => {
    const [venta] = await insertarVenta(e, ventaDeControl(e));

    expect(venta).toMatchObject({ numeroImpreso: 'CV-000001', clase: 'control', estado: 'vigente' });
  });

  it.each([
    ['sin turno en una caja con turno', { turnoId: null }, 'ventas_turno_segun_la_caja'],
    ['con un total que no cuadra', { total: '90.00' }, 'ventas_total_cuadra'],
    ['a crédito sin cliente', { condicion: 'credito' }, 'ventas_credito_con_cliente'],
    ['en otra moneda', { moneda: 'USD' }, 'ventas_solo_quetzales'],
    ['con NIT del receptor, siendo de control', { nitReceptor: '1234567' }, 'ventas_nit_solo_en_formal'],
    [
      'como pedido sin entrega pero entregada',
      { motivoDeControl: 'pedido_sin_entrega' },
      'ventas_pedido_sin_entrega_pendiente',
    ],
    ['de empresa inscrita sin motivo', { inscritaAlVender: true }, 'ventas_motivo_en_empresa_inscrita'],
    [
      'pendiente con fecha de entrega',
      { entrega: 'pendiente', entregadaEn: null, fechaDeEntrega: '2099-01-01' },
      'ventas_fecha_de_entrega_de_lo_entregado',
    ],
    ['entregada antes de su fecha', { fechaDeEntrega: '2000-01-01' }, 'ventas_fecha_de_entrega_no_antes'],
    ['sin numeración', { numeracionId: null, numeroImpreso: null }, 'ventas_numeracion_segun_clase'],
    ['con un número impreso que no es su número', { numeroImpreso: 'CV-000002' }, 'ventas_numero_impreso_es_el_numero'],
    [
      'con un dígito de más a la izquierda del número',
      { numero: 123, numeroImpreso: 'CV-1000123' },
      'ventas_numero_impreso_es_el_numero',
    ],
    ['con un número impreso mal formado', { numeroImpreso: 'cv-000001' }, 'ventas_numero_impreso_formato'],
    ['con año de numeración y sin el año impreso', { anioDeNumero: 2026 }, 'ventas_numero_impreso_con_el_anio'],
    ['con estado fiscal de una formal', { estadoFiscal: 'por_certificar' }, 'ventas_estado_fiscal_segun_clase'],
    ['entregada sin fecha de entrega', { entregadaEn: null }, 'ventas_entregada_con_fecha'],
    ['anulada sin quién ni por qué', { estado: 'anulada' }, 'ventas_anulacion_completa'],
    ['con una foto fiscal que no es un objeto', { fotoFiscal: [] }, 'ventas_foto_fiscal_acotada'],
  ] as const)('rechaza una venta %s', async (_caso, cambios, restriccion) => {
    const error = await errorDePostgres(insertarVenta(e, ventaDeControl(e, cambios as never)));

    expect(error?.constraint).toBe(restriccion);
  });

  it('no repite el número de su numeración ni la clave de idempotencia de quien vende', async () => {
    const clave = randomUUID();
    await insertarVenta(e, ventaDeControl(e, { numero: 7, numeroImpreso: 'CV-000007', claveDeIdempotencia: clave }));

    const mismoNumero = await errorDePostgres(
      insertarVenta(e, ventaDeControl(e, { numero: 7, numeroImpreso: 'CV-000007' })),
    );
    const mismaClave = await errorDePostgres(
      insertarVenta(e, ventaDeControl(e, { numero: 8, numeroImpreso: 'CV-000008', claveDeIdempotencia: clave })),
    );

    expect(mismoNumero?.constraint).toBe('ventas_numero_con_numeracion_unico');
    expect(mismaClave?.constraint).toBe('ventas_idempotencia_unica');
  });

  it('una forma de otra clase o una numeración de otra forma no pasan la llave', async () => {
    const comoFormal = ventaDeControl(e, {
      clase: 'formal',
      estadoFiscal: 'por_certificar',
      numeracionId: null,
      numeroImpreso: null,
      numero: 20,
    });

    expect((await errorDePostgres(insertarVenta(e, comoFormal)))?.constraint).toBe('ventas_forma_fk');
    expect(
      (
        await errorDePostgres(
          insertarVenta(e, ventaDeControl(e, { formaId: randomUUID(), numero: 21, numeroImpreso: 'CV-000021' })),
        )
      )?.constraint,
    ).toBe('ventas_forma_fk');
  });

  it('se anula sin borrarse: con la aplicación no hay `delete`', async () => {
    const [venta] = await insertarVenta(e, ventaDeControl(e, { numero: 30, numeroImpreso: 'CV-000030' }));
    const anular = enTransaccionSegura(contextoDe(e, e.usuarioA), (tx) =>
      tx
        .update(ventas)
        .set({
          estado: 'anulada',
          anuladoEn: new Date(),
          anuladoPor: e.usuarioA,
          motivoDeAnulacion: 'Error',
          fechaDeAnulacion: '2026-11-20',
        })
        .where(eq(ventas.id, venta!.id)),
    );
    const borrar = enTransaccionSegura(contextoDe(e, e.usuarioA), (tx) =>
      tx.delete(ventas).where(eq(ventas.id, venta!.id)),
    );

    expect(await errorDePostgres(anular)).toBeUndefined();
    expect((await errorDePostgres(borrar))?.code).toBe('42501');
  });

  it('no se puede cambiar el total de una venta ya registrada', async () => {
    const [venta] = await insertarVenta(e, ventaDeControl(e, { numero: 31, numeroImpreso: 'CV-000031' }));
    const cambiar = enTransaccionSegura(contextoDe(e, e.usuarioA), (tx) =>
      tx.update(ventas).set({ total: '1.00', subtotal: '1.00' }).where(eq(ventas.id, venta!.id)),
    );

    expect((await errorDePostgres(cambiar))?.code).toBe('42501');
  });
});

describe('seguridad por caja', () => {
  it('quien no tiene la caja no ve sus ventas, y con alcance total sí', async () => {
    await insertarVenta(e, ventaDeControl(e, { numero: 40, numeroImpreso: 'CV-000040' }));
    const ver = (contexto: ReturnType<typeof contextoDe>) =>
      enTransaccionSegura(contexto, (tx) =>
        tx.select({ numero: ventas.numero }).from(ventas).where(eq(ventas.numero, 40)),
      );

    expect(await ver(contextoDe(e, e.usuarioA))).toHaveLength(1);
    expect(await ver(contextoDe(e, e.usuarioB))).toHaveLength(0);
    expect(await ver(contextoDe(e, e.usuarioB, ['cuentas-por-cobrar.cajas']))).toHaveLength(1);
  });

  it('en la caja directa cada vendedor ve solo lo suyo (ventas, líneas y pagos)', async () => {
    const deA = await insertarVenta(e, enLaDirecta({ numero: 51, numeroImpreso: 'CV-000051' }));
    const deB = await insertarVenta(
      e,
      enLaDirecta({ numero: 52, numeroImpreso: 'CV-000052', vendidaPor: e.usuarioB }),
      contextoDe(e, e.usuarioB),
    );
    await agregarLineaYPago(deA[0]!.id, e.usuarioA);
    await agregarLineaYPago(deB[0]!.id, e.usuarioB);

    const vistoPor = (usuarioId: string, totales: string[] = []) =>
      enTransaccionSegura(contextoDe(e, usuarioId, totales), async (tx) => ({
        ventas: (await tx.select({ n: ventas.numero }).from(ventas).where(eq(ventas.cajaId, e.cajaDirectaId))).map(
          (v) => v.n,
        ),
        lineas: (await tx.select().from(lineasDeVenta).where(eq(lineasDeVenta.cajaId, e.cajaDirectaId))).length,
        pagos: (await tx.select().from(pagosDeVenta).where(eq(pagosDeVenta.cajaId, e.cajaDirectaId))).length,
      }));

    expect(await vistoPor(e.usuarioA)).toEqual({ ventas: [51], lineas: 1, pagos: 1 });
    expect(await vistoPor(e.usuarioB)).toEqual({ ventas: [52], lineas: 1, pagos: 1 });
    expect((await vistoPor(e.usuarioA, ['cuentas-por-cobrar.cajas'])).ventas.sort()).toEqual([51, 52]);
  });

  it('nadie escribe una venta de la directa a nombre de otro vendedor', async () => {
    const intruso = insertarVenta(e, enLaDirecta({ numero: 53, numeroImpreso: 'CV-000053', vendidaPor: e.usuarioB }));

    await expect(intruso).rejects.toThrow();
  });
});

async function agregarLineaYPago(ventaId: string, usuarioId: string): Promise<void> {
  await enTransaccionSegura(contextoDe(e, usuarioId), async (tx) => {
    await tx.insert(lineasDeVenta).values({
      empresaId: e.empresaId,
      ventaId,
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
    });
    await tx.insert(pagosDeVenta).values({
      empresaId: e.empresaId,
      ventaId,
      cajaId: e.cajaDirectaId,
      claseDeCaja: 'directa',
      medioId: e.medioId,
      monto: '100.00',
      recibido: '120.00',
      vuelto: '20.00',
    });
  });
}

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
    tx.update(pagosDeVenta).set({ vigente: false }).where(eq(pagosDeVenta.ventaId, ventaId)).returning(),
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
