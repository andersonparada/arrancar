/**
 * Prueba de integración contra PostgreSQL: «tiene ventas» no depende de las cajas que ve quien pregunta, igual que
 * `numeracion_en_uso`.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { grupoConexiones } from '../../../core/base-datos/conexion.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { enTransaccionSegura } from '../../../core/compartido/pruebas/en-transaccion-segura.js';
import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import {
  contextoDe,
  armarEscenario,
  insertarVenta,
  limpiarEscenario,
  ventaDeControl,
  type Escenario,
} from './escenario.soporte.js';
import { lineasDeVenta } from './lineas-de-venta.tablas.js';
import { productos } from './productos.tablas.js';
import { RepositorioProductosDrizzle } from './repositorio-productos.drizzle.js';

let e: Escenario;
let vendidoId: string;
let sinVentasId: string;

beforeAll(async () => {
  e = await armarEscenario('vcjproductosventas');
  const filas = await enTransaccionSegura(contextoDe(e, e.usuarioA), async (tx) => {
    const base = { empresaId: e.empresaId, tipo: 'servicio' as const, descarga: 'ninguna' as const, precio: '50' };
    const creados = await tx
      .insert(productos)
      .values([
        { ...base, nombre: 'Vendido' },
        { ...base, nombre: 'Sin ventas' },
      ])
      .returning({ id: productos.id });
    return creados;
  });
  [vendidoId, sinVentasId] = [filas[0]!.id, filas[1]!.id];
  const [venta] = await insertarVenta(e, ventaDeControl(e, { numero: 70, numeroImpreso: 'CV-000070' }));
  await enTransaccionSegura(contextoDe(e, e.usuarioA), (tx) =>
    tx.insert(lineasDeVenta).values({
      empresaId: e.empresaId,
      ventaId: venta!.id,
      cajaId: e.cajaId,
      orden: 1,
      productoId: vendidoId,
      descripcion: 'Vendido',
      tipo: 'servicio',
      descarga: 'ninguna',
      cantidad: '1',
      precioUnitario: '50.00',
      total: '50.00',
      claseFiscal: 'gravada',
      estadoDeDescarga: 'no_aplica',
    }),
  );
});

afterAll(async () => {
  await limpiarEscenario(e);
  await grupoConexiones.end();
});

const tieneVentas = (usuarioId: string, productoId: string) =>
  enTransaccionSegura(contextoDe(e, usuarioId), () =>
    new RepositorioProductosDrizzle().tieneVentas(Identificador.desde(productoId)),
  );

describe('productos con ventas', () => {
  it('quien no ve la caja de la venta también sabe que el producto tiene ventas', async () => {
    expect(await tieneVentas(e.usuarioB, vendidoId)).toBe(true);
    expect(await tieneVentas(e.usuarioA, vendidoId)).toBe(true);
    expect(await tieneVentas(e.usuarioB, sinVentasId)).toBe(false);
  });

  it('la consulta no deja abierto el alcance de las cajas para lo que sigue', async () => {
    const visibles = await enTransaccionSegura(contextoDe(e, e.usuarioB), async (_tx) => {
      await new RepositorioProductosDrizzle().tieneVentas(Identificador.desde(vendidoId));
      return transaccionEnCurso().select({ id: lineasDeVenta.id }).from(lineasDeVenta);
    });

    expect(visibles).toEqual([]);
  });
});
