import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import {
  AuditoriaEnMemoria,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { ProductoConVentas, ProductoInvalido } from '../../../dominio/producto.js';
import { ProductosEnMemoria, ReferenciasDeProductoEnMemoria } from '../../../pruebas/dobles-de-productos.js';
import type { SolicitudDeProducto } from '../../dto/producto.dto.js';
import { ActualizarProducto } from './actualizar-producto.js';
import { CrearProducto } from './crear-producto.js';
import { EliminarProducto } from './eliminar-producto.js';
import { ListarProductos } from './listar-productos.js';
import { ObtenerProducto } from './obtener-producto.js';

const operador = operadorDePrueba();
const ARTICULO = randomUUID();
const TERMINADO = randomUUID();

const servicio = (cambios: Partial<SolicitudDeProducto> = {}): SolicitudDeProducto => ({
  nombre: 'Corte de cabello',
  codigo: null,
  tipo: 'servicio',
  articuloId: null,
  descarga: null,
  precio: '50.00',
  categoriaDeVenta: null,
  conceptoDeIngresoId: null,
  claseFiscal: 'gravada',
  activo: true,
  componentes: [],
  ...cambios,
});

let auditoria: AuditoriaEnMemoria;
let registros: ProductosEnMemoria;

function casosDeUso() {
  registros = new ProductosEnMemoria();
  const referencias = new ReferenciasDeProductoEnMemoria(registros);
  referencias.articulos.set(ARTICULO, { id: ARTICULO, tipoDeInventario: 'mercaderia' });
  referencias.articulos.set(TERMINADO, { id: TERMINADO, tipoDeInventario: 'producto_terminado' });
  auditoria = new AuditoriaEnMemoria();
  const dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    repositorio: registros,
    consultas: registros,
    referencias,
    auditoria,
  };
  return {
    listar: new ListarProductos(dependencias),
    obtener: new ObtenerProducto(dependencias),
    crear: new CrearProducto(dependencias),
    actualizar: new ActualizarProducto(dependencias),
    eliminar: new EliminarProducto(dependencias),
  };
}

let casos: ReturnType<typeof casosDeUso>;

beforeEach(() => {
  casos = casosDeUso();
});

describe('productos', () => {
  it('registra un servicio y aparece en la lista, sin descarga', async () => {
    const creado = await casos.crear.ejecutar(operador, servicio());

    expect(creado).toMatchObject({ tipo: 'servicio', descarga: 'ninguna', articuloId: null, precio: '50.00' });
    expect(await casos.listar.ejecutar(operador)).toEqual([creado]);
  });

  it('un artículo descarga por existencia y exige su artículo de Inventarios', async () => {
    const creado = await casos.crear.ejecutar(operador, servicio({ tipo: 'articulo', articuloId: ARTICULO }));
    const sinArticulo = casos.crear.ejecutar(operador, servicio({ nombre: 'Otro', tipo: 'articulo' }));

    expect(creado.descarga).toBe('existencia');
    await expect(sinArticulo).rejects.toThrow(ProductoInvalido);
  });

  it('un servicio y un combo no llevan artículo', async () => {
    const conArticulo = casos.crear.ejecutar(operador, servicio({ articuloId: ARTICULO }));

    await expect(conArticulo).rejects.toThrow(ProductoInvalido);
  });

  it('un platillo apunta a un producto terminado y descarga por existencia o por receta', async () => {
    const porReceta = await casos.crear.ejecutar(
      operador,
      servicio({ tipo: 'platillo', articuloId: TERMINADO, descarga: 'receta' }),
    );
    const mercaderia = casos.crear.ejecutar(
      operador,
      servicio({ nombre: 'Otro', tipo: 'platillo', articuloId: ARTICULO }),
    );

    expect(porReceta.descarga).toBe('receta');
    await expect(mercaderia).rejects.toThrow('producto terminado');
  });

  it('el artículo debe existir en la empresa', async () => {
    const inexistente = casos.crear.ejecutar(operador, servicio({ tipo: 'articulo', articuloId: randomUUID() }));

    await expect(inexistente).rejects.toThrow('no existe en Inventarios');
  });

  it('el precio es mayor que cero y con dos decimales', async () => {
    await expect(casos.crear.ejecutar(operador, servicio({ precio: '0.00' }))).rejects.toThrow(ProductoInvalido);
    await expect(casos.crear.ejecutar(operador, servicio({ precio: '10.999' }))).rejects.toThrow(ProductoInvalido);
    await expect(casos.crear.ejecutar(operador, servicio({ precio: '-5' }))).rejects.toThrow(ProductoInvalido);
  });

  it('no se registra sin nombre', async () => {
    await expect(casos.crear.ejecutar(operador, servicio({ nombre: '  ' }))).rejects.toThrow(ProductoInvalido);
  });

  it('avisa si no existe o es de otra empresa', async () => {
    await expect(casos.obtener.ejecutar(operador, randomUUID())).rejects.toThrow(RecursoNoEncontrado);
  });
});

describe('combos', () => {
  it('un combo suma componentes con su cantidad', async () => {
    const taza = await casos.crear.ejecutar(operador, servicio({ nombre: 'Café', precio: '8.00' }));
    const pan = await casos.crear.ejecutar(operador, servicio({ nombre: 'Pan', precio: '4.00' }));

    const combo = await casos.crear.ejecutar(
      operador,
      servicio({
        nombre: 'Desayuno',
        tipo: 'combo',
        precio: '10.00',
        componentes: [
          { productoId: taza.id, cantidad: '1' },
          { productoId: pan.id, cantidad: '2.5' },
        ],
      }),
    );

    expect(combo.descarga).toBe('ninguna');
    expect(combo.componentes.map((c) => c.productoNombre).sort()).toEqual(['Café', 'Pan']);
  });

  it('un combo sin componentes, repetidos o con una cantidad en cero se rechaza', async () => {
    const taza = await casos.crear.ejecutar(operador, servicio({ nombre: 'Café' }));
    const combo = (componentes: SolicitudDeProducto['componentes']) =>
      casos.crear.ejecutar(operador, servicio({ nombre: 'Combo', tipo: 'combo', componentes }));

    await expect(combo([])).rejects.toThrow('al menos un componente');
    await expect(
      combo([
        { productoId: taza.id, cantidad: '1' },
        { productoId: taza.id, cantidad: '1' },
      ]),
    ).rejects.toThrow('repetirse');
    await expect(combo([{ productoId: taza.id, cantidad: '0' }])).rejects.toThrow(ProductoInvalido);
  });

  it('un componente no puede ser otro combo ni un producto que no existe', async () => {
    const taza = await casos.crear.ejecutar(operador, servicio({ nombre: 'Café' }));
    const interno = await casos.crear.ejecutar(
      operador,
      servicio({ nombre: 'Interno', tipo: 'combo', componentes: [{ productoId: taza.id, cantidad: '1' }] }),
    );
    const externo = (productoId: string) =>
      casos.crear.ejecutar(
        operador,
        servicio({ nombre: 'Externo', tipo: 'combo', componentes: [{ productoId, cantidad: '1' }] }),
      );

    await expect(externo(interno.id)).rejects.toThrow('otro combo');
    await expect(externo(randomUUID())).rejects.toThrow('no existe');
  });

  it('un combo no puede ser componente de sí mismo al editarlo', async () => {
    const taza = await casos.crear.ejecutar(operador, servicio({ nombre: 'Café' }));
    const combo = await casos.crear.ejecutar(
      operador,
      servicio({ nombre: 'Desayuno', tipo: 'combo', componentes: [{ productoId: taza.id, cantidad: '1' }] }),
    );

    const propio = casos.actualizar.ejecutar(operador, {
      productoId: combo.id,
      solicitud: servicio({
        nombre: 'Desayuno',
        tipo: 'combo',
        componentes: [{ productoId: combo.id, cantidad: '1' }],
      }),
    });

    await expect(propio).rejects.toThrow('de sí mismo');
  });

  it('un producto que ya es componente de un combo no puede volverse combo', async () => {
    const taza = await casos.crear.ejecutar(operador, servicio({ nombre: 'Café' }));
    await casos.crear.ejecutar(
      operador,
      servicio({ nombre: 'Desayuno', tipo: 'combo', componentes: [{ productoId: taza.id, cantidad: '1' }] }),
    );
    const pan = await casos.crear.ejecutar(operador, servicio({ nombre: 'Pan' }));

    const comoCombo = (productoId: string) =>
      casos.actualizar.ejecutar(operador, {
        productoId,
        solicitud: servicio({
          nombre: 'Nuevo',
          tipo: 'combo',
          componentes: [{ productoId: pan.id, cantidad: '1' }],
          precio: '50.00',
        }),
      });

    await expect(comoCombo(taza.id)).rejects.toThrow('ya es componente');
  });

  it('el precio del combo debe alcanzar para un centavo por componente', async () => {
    const a = await casos.crear.ejecutar(operador, servicio({ nombre: 'A' }));
    const b = await casos.crear.ejecutar(operador, servicio({ nombre: 'B' }));
    const barato = casos.crear.ejecutar(
      operador,
      servicio({
        nombre: 'Barato',
        tipo: 'combo',
        precio: '0.01',
        componentes: [
          { productoId: a.id, cantidad: '1' },
          { productoId: b.id, cantidad: '1' },
        ],
      }),
    );

    await expect(barato).rejects.toThrow('combo_sin_reparto');
  });

  it('quien no es combo no puede traer componentes', async () => {
    const taza = await casos.crear.ejecutar(operador, servicio({ nombre: 'Café' }));
    const raro = casos.crear.ejecutar(
      operador,
      servicio({ nombre: 'Raro', componentes: [{ productoId: taza.id, cantidad: '1' }] }),
    );

    await expect(raro).rejects.toThrow('Solo un combo');
  });
});

describe('cambios, precios auditados y bajas', () => {
  it('cambiar el precio queda en la auditoría como corrección con el antes y el después', async () => {
    const creado = await casos.crear.ejecutar(operador, servicio());

    const cambiado = await casos.actualizar.ejecutar(operador, {
      productoId: creado.id,
      solicitud: servicio({ precio: '60.00' }),
    });

    expect(cambiado.precio).toBe('60.00');
    expect(auditoria.acciones()).toEqual(['cuentas-por-cobrar.productos:corregir']);
    expect(auditoria.entradas[0]!.anterior).toMatchObject({ antes: { precio: '50.00' }, despues: { precio: '60.00' } });
  });

  it('cambiar otro dato no audita nada', async () => {
    const creado = await casos.crear.ejecutar(operador, servicio());

    await casos.actualizar.ejecutar(operador, {
      productoId: creado.id,
      solicitud: servicio({ categoriaDeVenta: 'Cabello' }),
    });

    expect(auditoria.acciones()).toEqual([]);
  });

  it('se inactiva y se reactiva con auditoría', async () => {
    const creado = await casos.crear.ejecutar(operador, servicio());

    await casos.actualizar.ejecutar(operador, { productoId: creado.id, solicitud: servicio({ activo: false }) });
    await casos.actualizar.ejecutar(operador, { productoId: creado.id, solicitud: servicio({ activo: true }) });

    expect(auditoria.acciones()).toEqual([
      'cuentas-por-cobrar.productos:inactivar',
      'cuentas-por-cobrar.productos:reactivar',
    ]);
  });

  it('con ventas ya no cambia su tipo, pero sí su precio y su nombre', async () => {
    const creado = await casos.crear.ejecutar(operador, servicio());
    registros.conVentas.add(creado.id);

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
    expect(auditoria.entradas).toEqual([
      { recurso: 'cuentas-por-cobrar.productos', registroId: creado.id, accion: 'eliminar', anterior: creado },
    ]);
  });
});
