/**
 * Prueba de integración contra PostgreSQL: los checks de las líneas y los pagos de una venta (importe, descuento, combos
 * y vuelto).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { grupoConexiones } from '../../../core/base-datos/conexion.js';
import { enTransaccionSegura } from '../../../core/compartido/pruebas/en-transaccion-segura.js';
import { lineasDeVenta } from './lineas-de-venta.tablas.js';
import { pagosDeVenta } from './pagos-de-venta.tablas.js';
import { productos } from './productos.tablas.js';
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
  e = await armarEscenario('lineaspagosprueba');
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

describe('líneas y pagos', () => {
  const linea = (cambios: Partial<typeof lineasDeVenta.$inferInsert>, ventaId: string) => ({
    empresaId: e.empresaId,
    ventaId,
    cajaId: e.cajaId,
    orden: 1,
    productoId,
    descripcion: 'Servicio',
    tipo: 'servicio' as const,
    descarga: 'ninguna' as const,
    cantidad: '2',
    precioUnitario: '50.00',
    total: '100.00',
    claseFiscal: 'gravada' as const,
    estadoDeDescarga: 'no_aplica' as const,
    ...cambios,
  });
  let ventaId: string;

  beforeAll(async () => {
    ventaId = (await insertarVenta(e, ventaDeControl(e, { numero: 60, numeroImpreso: 'CV-000060' })))[0]!.id;
  });

  it.each([
    ['con un total que no es cantidad por precio', { total: '99.00' }, 'lineas_de_venta_total_cuadra'],
    ['con un descuento mayor al importe', { descuento: '101.00', total: '1.00' }, 'lineas_de_venta_descuento_acotado'],
    ['con descuento y sin quién lo dio', { descuento: '10.00', total: '90.00' }, 'lineas_de_venta_descuento_con_autor'],
    ['con cantidad cero', { cantidad: '0' }, 'lineas_de_venta_cantidad_positiva'],
    ['de un tipo desconocido', { tipo: 'otro' as never }, 'lineas_de_venta_tipo_valido'],
  ] as const)('rechaza una línea %s', async (_caso, cambios, restriccion) => {
    const insertar = enTransaccionSegura(contextoDe(e, e.usuarioA), (tx) =>
      tx.insert(lineasDeVenta).values(linea(cambios as never, ventaId)),
    );

    expect((await errorDePostgres(insertar))?.constraint).toBe(restriccion);
  });

  it('un componente de combo guarda su parte del total y no tiene que cuadrar con su precio', async () => {
    const [combo] = await enTransaccionSegura(contextoDe(e, e.usuarioA), (tx) =>
      tx
        .insert(lineasDeVenta)
        .values(linea({ orden: 2 }, ventaId))
        .returning(),
    );
    const componente = enTransaccionSegura(contextoDe(e, e.usuarioA), (tx) =>
      tx
        .insert(lineasDeVenta)
        .values(linea({ orden: 3, lineaDeComboId: combo!.id, total: '40.00', cantidad: '1' }, ventaId)),
    );

    expect(await errorDePostgres(componente)).toBeUndefined();
  });

  it('el vuelto es lo recibido menos lo pagado', async () => {
    const pagar = (cambios: Partial<typeof pagosDeVenta.$inferInsert>) =>
      enTransaccionSegura(contextoDe(e, e.usuarioA), (tx) =>
        tx.insert(pagosDeVenta).values({
          empresaId: e.empresaId,
          ventaId,
          cajaId: e.cajaId,
          turnoId: e.turnoId,
          claseDeCaja: 'con_turno',
          medioId: e.medioId,
          monto: '100.00',
          ...cambios,
        }),
      );

    expect(await errorDePostgres(pagar({ recibido: '120.00', vuelto: '15.00' }))).toMatchObject({
      constraint: 'pagos_de_venta_vuelto_cuadra',
    });
    expect(await errorDePostgres(pagar({ turnoId: null }))).toMatchObject({
      constraint: 'pagos_de_venta_turno_segun_la_caja',
    });
    expect(await errorDePostgres(pagar({ recibido: '120.00', vuelto: '20.00' }))).toBeUndefined();
  });
});
