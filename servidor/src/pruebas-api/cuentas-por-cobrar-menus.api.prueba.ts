import { beforeAll, describe, expect, it } from 'vitest';
import { CAJAS, P, prepararVentas, VENTAS, ventaDe, type EscenarioDeVentas } from './ventas-y-cobros.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
const MENUS = `/api/${P}/menus`;
const MOSTRADOR = `/api/${P}/mostrador`;
let e: EscenarioDeVentas;

beforeAll(async () => {
  e = await prepararVentas(entorno, 'Menus');
});

const menu = (nombre: string, cambios: Record<string, unknown> = {}) => ({
  fecha: HOY,
  nombre,
  renglones: [{ productoId: e.productos.corte, precioDelDia: '40.00', cupo: 3 }],
  ...cambios,
});

const venderDelMenu = (menuId: string, productoId = e.productos.corte) =>
  e.vendedor.post(
    VENTAS,
    ventaDe(e, {
      lineas: [{ productoId, menuId, cantidad: '2' }],
      pagos: [{ medioId: e.medios.efectivo, monto: '80.00' }],
    }),
  );

describe('menú del día', () => {
  it('cobra el precio del día, cuenta el cupo y no deja borrar lo vendido', async () => {
    const creado = await e.cuenta.propietario.post(MENUS, menu('Almuerzo'));

    const vendida = await venderDelMenu(creado.cuerpo.id);
    const fuera = await venderDelMenu(creado.cuerpo.id, e.productos.bien);
    const delMostrador = await e.vendedor.get(`${MOSTRADOR}/menu`);
    const borrado = await e.cuenta.propietario.delete(`${MENUS}/${creado.cuerpo.id}`);

    expect(creado.estado).toBe(201);
    expect(vendida.cuerpo).toMatchObject({ total: '80.00' });
    expect(fuera.cuerpo.error.codigo).toBe('producto_fuera_del_menu');
    expect(delMostrador.cuerpo).toMatchObject([{ renglones: [{ precio: '40.00', cupo: 3, queda: 1 }] }]);
    expect(borrado.cuerpo.error.codigo).toBe('menu_con_ventas');
  });

  it('se edita, deja rastro del precio y se elimina si no se vendió', async () => {
    const creado = (await e.cuenta.propietario.post(MENUS, menu('Cena'))).cuerpo;

    const editado = await e.cuenta.propietario.put(`${MENUS}/${creado.id}`, menu('Cena', { activo: false }));
    const repetido = await e.cuenta.propietario.post(MENUS, menu('Cena'));
    const borrado = await e.cuenta.propietario.delete(`${MENUS}/${creado.id}`);

    expect(editado.cuerpo).toMatchObject({ activo: false });
    expect(repetido.estado).toBe(409);
    expect(borrado.estado).toBe(204);
    const rastro = await comoPropietario<{ accion: string }>(
      `select accion from core.auditoria where registro_id = $1 order by creado_en`,
      [creado.id],
    );
    expect(rastro.map((entrada) => entrada.accion)).toEqual(['corregir', 'inactivar', 'eliminar']);
  });

  it('un servicio no admite lote', async () => {
    const respuesta = await e.vendedor.post(
      VENTAS,
      ventaDe(e, {
        lineas: [{ productoId: e.productos.corte, loteId: e.productos.corte, cantidad: '1' }],
      }),
    );

    expect(respuesta.cuerpo.error.codigo).toBe('venta_invalida');
  });
});

describe('quien arma el menú sin poder vender ni ver las cajas', () => {
  it('crea y edita con su propia lista, sin costos ni existencias', async () => {
    const cocina = await crearUsuarioConPermisos(entorno, e.cuenta, {
      ...{ nombres: 'Carla', apellidos: 'Cocina' },
      permisos: ['ver', 'crear', 'editar', 'eliminar'].map((accion) => `${P}.menus.${accion}`),
    });

    const productos = await cocina.get(`${MENUS}/productos`);
    const creado = await cocina.post(MENUS, menu('Refacción'));
    const editado = await cocina.put(`${MENUS}/${creado.cuerpo.id}`, menu('Refacción', { activo: false }));
    const mostrador = await cocina.get(MOSTRADOR);

    expect(productos.estado).toBe(200);
    expect(Object.keys(productos.cuerpo[0]).sort()).toEqual(['activo', 'id', 'nombre', 'precio']);
    expect([creado.estado, editado.estado]).toEqual([201, 200]);
    expect(mostrador.estado).toBe(403);
  });

  it('el cupo y el borrado cuentan lo vendido en cajas que no ve', async () => {
    const otra = await crearUsuarioConPermisos(entorno, e.cuenta, {
      ...{ nombres: 'Sofía', apellidos: 'Sincajas' },
      permisos: [`${P}.menus.ver`, `${P}.menus.eliminar`, `${P}.ventas.crear`],
    });
    const creado = (await e.cuenta.propietario.post(MENUS, menu('Refacción dos'))).cuerpo;
    expect((await venderDelMenu(creado.id)).estado).toBe(201);

    const delMostrador = (await otra.get(`${MOSTRADOR}/menu`)).cuerpo as {
      id: string;
      renglones: { queda: number }[];
    }[];
    const borrado = await otra.delete(`${MENUS}/${creado.id}`);

    expect(delMostrador.find((m) => m.id === creado.id)!.renglones[0]!.queda).toBe(1);
    expect(borrado.cuerpo.error.codigo).toBe('menu_con_ventas');
  });
});

describe('el mostrador y los accesos', () => {
  it('con solo vender se lee el catálogo', async () => {
    const respuesta = await e.sinControl.get(MOSTRADOR);

    expect(respuesta.estado).toBe(200);
    expect(respuesta.cuerpo.cajas.map((caja: { id: string }) => caja.id)).toContain(e.cajaId);
    expect(respuesta.cuerpo.turnosAbiertos).toMatchObject([{ id: e.turnoId }]);
    expect(respuesta.cuerpo.productos.length).toBeGreaterThan(0);
  });

  it('sin bodegas en las cajas no hay avisos', async () => {
    const respuesta = await e.cuenta.propietario.get(`${CAJAS}/accesos/${e.vendedorId}/avisos`);

    expect(respuesta.cuerpo).toEqual([]);
  });
});
