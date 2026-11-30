/**
 * Prueba de integración contra PostgreSQL: productos, combos y menús del día: checks, únicos y aislamiento por empresa.
 */
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { grupoConexiones, type Transaccion } from '../../../core/base-datos/conexion.js';
import { enTransaccionSegura } from '../../../core/compartido/pruebas/en-transaccion-segura.js';
import { componentesDeCombo, menusDelDia, renglonesDeMenu } from './combos-y-menus.tablas.js';
import { productos } from './productos.tablas.js';
import {
  armarEscenario,
  contextoDe,
  errorDePostgres,
  HOY,
  limpiarEscenario,
  type Escenario,
} from './escenario.soporte.js';

let e: Escenario;

beforeAll(async () => {
  e = await armarEscenario('productosprueba');
});

afterAll(async () => {
  await limpiarEscenario(e);
  await grupoConexiones.end();
});

const comoA = () => contextoDe(e, e.usuarioA);
const hacer = <R>(consulta: (tx: Transaccion) => Promise<R>) => enTransaccionSegura(comoA(), consulta);
const constraintDe = async (operacion: Promise<unknown>) => (await errorDePostgres(operacion))?.constraint;

describe('productos, combos y menús', () => {
  type Producto = typeof productos.$inferInsert;
  const producto = (cambios: Partial<Producto> = {}): Producto => ({
    empresaId: e.empresaId,
    nombre: `Producto ${randomUUID()}`,
    tipo: 'servicio',
    descarga: 'ninguna',
    precio: '25.00',
    ...cambios,
  });
  const crear = (cambios: Partial<Producto> = {}) =>
    hacer((tx) => tx.insert(productos).values(producto(cambios)).returning());

  it.each([
    [
      'un artículo sin artículo de Inventarios',
      { tipo: 'articulo' as const, descarga: 'existencia' as const },
      'productos_articulo_segun_tipo',
    ],
    ['un servicio que descarga existencia', { descarga: 'existencia' as const }, 'productos_descarga_segun_tipo'],
    [
      'un combo que descarga por receta',
      { tipo: 'combo' as const, descarga: 'receta' as const },
      'productos_descarga_segun_tipo',
    ],
    ['un precio de cero', { precio: '0' }, 'productos_precio_positivo'],
    ['una clase fiscal inventada', { claseFiscal: 'otra' as never }, 'productos_clase_fiscal_valida'],
    ['un tipo inventado', { tipo: 'regalo' as never }, 'productos_tipo_valido'],
  ])('rechaza %s', async (_caso, cambios, restriccion) => {
    expect(await constraintDe(crear(cambios as Partial<Producto>))).toBe(restriccion);
  });

  it('un bien sin existencia y un combo se guardan sin artículo', async () => {
    const [bien] = await crear({ tipo: 'bien_sin_existencia' });
    const [combo] = await crear({ tipo: 'combo' });

    expect([bien!.articuloId, combo!.articuloId]).toEqual([null, null]);
  });

  it('el nombre y el código no se repiten en la empresa', async () => {
    await crear({ nombre: 'Café', codigo: 'CAFE-1' });

    expect(await constraintDe(crear({ nombre: 'CAFÉ' }))).toBe('productos_nombre_unico');
    expect(await constraintDe(crear({ codigo: 'CAFE-1' }))).toBe('productos_codigo_unico');
    await expect(crear({ codigo: null })).resolves.toBeTruthy();
  });

  it('un combo no es su propio componente y la cantidad es positiva', async () => {
    const [combo] = await crear({ tipo: 'combo' });
    const [parte] = await crear();
    const consigo = hacer((tx) =>
      tx
        .insert(componentesDeCombo)
        .values({ empresaId: e.empresaId, comboId: combo!.id, productoId: combo!.id, cantidad: '1' }),
    );
    const enCero = hacer((tx) =>
      tx
        .insert(componentesDeCombo)
        .values({ empresaId: e.empresaId, comboId: combo!.id, productoId: parte!.id, cantidad: '0' }),
    );

    expect(await constraintDe(consigo)).toBe('componentes_de_combo_distintos');
    expect(await constraintDe(enCero)).toBe('componentes_de_combo_cantidad_positiva');
  });

  it('un menú por fecha y nombre, y sus renglones con precio del día positivo y cupo no negativo', async () => {
    const [menu] = await hacer((tx) =>
      tx.insert(menusDelDia).values({ empresaId: e.empresaId, fecha: HOY, nombre: 'Almuerzo' }).returning(),
    );
    const [plato] = await crear();
    const repetido = hacer((tx) =>
      tx.insert(menusDelDia).values({ empresaId: e.empresaId, fecha: HOY, nombre: 'Almuerzo' }),
    );
    const renglon = (cambios: Partial<typeof renglonesDeMenu.$inferInsert>) =>
      hacer((tx) =>
        tx
          .insert(renglonesDeMenu)
          .values({ empresaId: e.empresaId, menuId: menu!.id, productoId: plato!.id, ...cambios }),
      );

    expect(await constraintDe(repetido)).toBe('menus_del_dia_fecha_nombre_unico');
    expect(await constraintDe(renglon({ precioDelDia: '0' }))).toBe('renglones_de_menu_precio_positivo');
    expect(await constraintDe(renglon({ cupo: -1 }))).toBe('renglones_de_menu_cupo_no_negativo');
    expect(await constraintDe(renglon({ precioDelDia: '30.00', cupo: 10 }))).toBeUndefined();
  });

  it('cada empresa ve solo sus productos', async () => {
    const otra = contextoDe({ ...e, empresaId: e.otraEmpresaId }, e.usuarioA);

    const vistos = await enTransaccionSegura(otra, (tx) => tx.select().from(productos));

    expect(vistos).toHaveLength(0);
  });
});
