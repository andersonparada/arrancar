import { beforeEach, describe, expect, it } from 'vitest';
import { ControlDeExistenciasEncendido, RequiereInventarios } from '../../../dominio/errores-de-descarga.js';
import { ProductoInvalido } from '../../../dominio/producto.js';
import { ARTICULO, casosDeUso, operador, servicio } from './casos-uso-de-productos.soporte.js';

let c: ReturnType<typeof casosDeUso>;

beforeEach(() => {
  c = casosDeUso();
});

const crearArticulo = () =>
  c.crear.ejecutar(operador, servicio({ nombre: 'Refresco', tipo: 'articulo', articuloId: ARTICULO }));

describe('Vender sin control de existencia', () => {
  it('con el control apagado pasa el artículo a bien sin existencia y lo audita como corrección', async () => {
    const { id } = await crearArticulo();
    c.control.encendido = false;

    const [cambiado] = await c.venderSinControl.ejecutar(operador, [id]);

    expect(cambiado).toMatchObject({ tipo: 'bien_sin_existencia', articuloId: null, descarga: 'ninguna' });
    expect(c.auditoria.acciones()).toContain('cuentas-por-cobrar.productos:corregir');
  });

  it('con el control encendido se rechaza, y un servicio no tiene nada que cambiar', async () => {
    const { id } = await crearArticulo();
    await expect(c.venderSinControl.ejecutar(operador, [id])).rejects.toThrow(ControlDeExistenciasEncendido);

    c.control.encendido = false;
    const corte = await c.crear.ejecutar(operador, servicio());
    await expect(c.venderSinControl.ejecutar(operador, [corte.id])).rejects.toThrow(ProductoInvalido);
  });
});

describe('Vincular a un artículo', () => {
  it('pasa un bien sin existencia a artículo, solo con el control encendido', async () => {
    const { id } = await c.crear.ejecutar(operador, servicio({ nombre: 'Repuesto', tipo: 'bien_sin_existencia' }));
    c.control.encendido = false;
    await expect(c.vincular.ejecutar(operador, { productoId: id, articuloId: ARTICULO })).rejects.toThrow(
      RequiereInventarios,
    );

    c.control.encendido = true;
    const vinculado = await c.vincular.ejecutar(operador, { productoId: id, articuloId: ARTICULO });

    expect(vinculado).toMatchObject({ tipo: 'articulo', articuloId: ARTICULO, descarga: 'existencia' });
  });
});
