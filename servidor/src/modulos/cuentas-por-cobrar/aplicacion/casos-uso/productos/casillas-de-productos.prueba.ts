import { beforeEach, describe, expect, it } from 'vitest';
import { operadorDePrueba } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { ProductoInvalido } from '../../../dominio/producto.js';
import { armarCasosDeProductos, servicio } from './preparacion-de-productos.soporte.js';

const operador = operadorDePrueba();
let casos: ReturnType<typeof armarCasosDeProductos>;

const res = (cambios = {}) =>
  servicio({ nombre: 'Res en pie', tipo: 'bien_sin_existencia', fueraDeBodega: true, ...cambios });
const permitir = () =>
  casos.permisos.darPermisos(operador.usuarioId, ['cuentas-por-cobrar.productos.vender-sin-control']);

beforeEach(() => {
  casos = armarCasosDeProductos();
});

describe('el precio que se pacta en cada venta', () => {
  it('admite cero solo con la casilla', async () => {
    await expect(casos.crear.ejecutar(operador, servicio({ precio: '0' }))).rejects.toThrow(ProductoInvalido);
    const creado = await casos.crear.ejecutar(operador, servicio({ precio: '0', precioAlVender: true }));

    expect(creado).toMatchObject({ precio: '0', precioAlVender: true });
  });

  it('cambiar la casilla queda en la auditoría', async () => {
    const creado = await casos.crear.ejecutar(operador, servicio());
    await casos.actualizar.ejecutar(operador, {
      productoId: creado.id,
      solicitud: servicio({ precioAlVender: true }),
    });

    expect(casos.auditoria.acciones()).toContain('cuentas-por-cobrar.productos:corregir');
  });
});

describe('«No pasa por bodega»', () => {
  it('pide su permiso', async () => {
    await expect(casos.crear.ejecutar(operador, res())).rejects.toMatchObject({ codigo: 'sin_permiso' });
    permitir();

    expect(await casos.crear.ejecutar(operador, res())).toMatchObject({ fueraDeBodega: true });
    expect(casos.auditoria.entradas).toHaveLength(1);
  });

  it('no se marca si hay un artículo activo con el mismo nombre', async () => {
    permitir();
    casos.referencias.articulosActivos.add('res en pie');

    await expect(casos.crear.ejecutar(operador, res())).rejects.toThrow('Ya hay un artículo de bodega');
  });

  it('renombrarlo pide el permiso, repite la revisión del nombre y queda en la auditoría', async () => {
    permitir();
    const creado = await casos.crear.ejecutar(operador, res());
    casos.referencias.articulosActivos.add('concentrado');
    const renombrar = (nombre: string) =>
      casos.actualizar.ejecutar(operador, { productoId: creado.id, solicitud: res({ nombre }) });

    await expect(renombrar('Concentrado')).rejects.toThrow('Ya hay un artículo de bodega');
    await renombrar('Novillo en pie');
    expect(casos.auditoria.entradas).toHaveLength(2);
    casos.permisos.darPermisos(operador.usuarioId, []);
    await expect(renombrar('Toro en pie')).rejects.toMatchObject({ codigo: 'sin_permiso' });
  });

  it('sin Inventarios, el ya marcado se renombra sin nombrar ese módulo', async () => {
    permitir();
    const creado = await casos.crear.ejecutar(operador, res());
    casos.modulos.activos = false;
    const cambio = { productoId: creado.id, solicitud: res({ nombre: 'Novillo en pie' }) };

    await expect(casos.actualizar.ejecutar(operador, cambio)).resolves.toMatchObject({ nombre: 'Novillo en pie' });
  });

  it('solo es de un bien sin existencia', async () => {
    permitir();

    await expect(casos.crear.ejecutar(operador, res({ tipo: 'servicio' }))).rejects.toThrow(ProductoInvalido);
  });
});
