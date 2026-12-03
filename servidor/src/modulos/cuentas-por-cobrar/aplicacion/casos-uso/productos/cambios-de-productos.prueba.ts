import { beforeEach, describe, expect, it } from 'vitest';
import { operadorDePrueba } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { ProductoConVentas } from '../../../dominio/producto.js';
import { armarCasosDeProductos, servicio } from './preparacion-de-productos.soporte.js';

const operador = operadorDePrueba();
let casos: ReturnType<typeof armarCasosDeProductos>;

beforeEach(() => {
  casos = armarCasosDeProductos();
});

describe('cambios, precios auditados y bajas', () => {
  it('cambiar el precio queda en la auditoría como corrección con el antes y el después', async () => {
    const creado = await casos.crear.ejecutar(operador, servicio());

    const cambiado = await casos.actualizar.ejecutar(operador, {
      productoId: creado.id,
      solicitud: servicio({ precio: '60.00' }),
    });

    expect(cambiado.precio).toBe('60.00');
    expect(casos.auditoria.acciones()).toEqual(['cuentas-por-cobrar.productos:corregir']);
    expect(casos.auditoria.entradas[0]!.anterior).toMatchObject({
      antes: { precio: '50.00' },
      despues: { precio: '60.00' },
    });
  });

  it('cambiar otro dato no audita nada', async () => {
    const creado = await casos.crear.ejecutar(operador, servicio());

    await casos.actualizar.ejecutar(operador, {
      productoId: creado.id,
      solicitud: servicio({ categoriaDeVenta: 'Cabello' }),
    });

    expect(casos.auditoria.acciones()).toEqual([]);
  });

  it('se inactiva y se reactiva con auditoría', async () => {
    const creado = await casos.crear.ejecutar(operador, servicio());

    await casos.actualizar.ejecutar(operador, { productoId: creado.id, solicitud: servicio({ activo: false }) });
    await casos.actualizar.ejecutar(operador, { productoId: creado.id, solicitud: servicio({ activo: true }) });

    expect(casos.auditoria.acciones()).toEqual([
      'cuentas-por-cobrar.productos:inactivar',
      'cuentas-por-cobrar.productos:reactivar',
    ]);
  });

  it('con ventas ya no cambia su tipo, pero sí su precio y su nombre', async () => {
    const creado = await casos.crear.ejecutar(operador, servicio());
    casos.registros.conVentas.add(creado.id);

    const cambioDeTipo = casos.actualizar.ejecutar(operador, {
      productoId: creado.id,
      solicitud: servicio({ tipo: 'bien_sin_existencia' }),
    });
    const cambioDePrecio = await casos.actualizar.ejecutar(operador, {
      productoId: creado.id,
      solicitud: servicio({ nombre: 'Corte', precio: '55.00' }),
    });

    await expect(cambioDeTipo).rejects.toThrow(ProductoConVentas);
    expect(cambioDePrecio).toMatchObject({ nombre: 'Corte', precio: '55.00' });
  });

  it('elimina un producto y queda en la auditoría con cómo estaba', async () => {
    const creado = await casos.crear.ejecutar(operador, servicio());

    await casos.eliminar.ejecutar(operador, creado.id);

    expect(await casos.listar.ejecutar(operador)).toEqual([]);
    expect(casos.auditoria.entradas).toEqual([
      { recurso: 'cuentas-por-cobrar.productos', registroId: creado.id, accion: 'eliminar', anterior: creado },
    ]);
  });
});
