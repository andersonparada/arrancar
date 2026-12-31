import { beforeEach, describe, expect, it } from 'vitest';
import { operadorDePrueba } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { dependenciasDeRecetasEnMemoria } from '../../../pruebas/dobles-de-recetas.js';
import type { SolicitudDeReceta } from '../../dto/receta.dto.js';
import { CambiarEstadoDeReceta } from './cambiar-estado-de-receta.js';
import { CambiarFormaDeReceta } from './cambiar-forma-de-receta.js';
import { CrearReceta } from './crear-receta.js';
import { EliminarReceta } from './eliminar-receta.js';
import { GuardarBorrador } from './guardar-borrador.js';
import { PublicarVersion } from './publicar-version.js';

const operador = operadorDePrueba();
const conCostos = { verCostos: true };
const sinCostos = { verCostos: false };

const solicitud = (cambios: Partial<SolicitudDeReceta> = {}): SolicitudDeReceta => ({
  articuloId: 'mermelada',
  nombre: 'Mermelada',
  seHace: 'por_lote',
  rinde: 'un_producto',
  version: {
    rendimiento: '100',
    unidadId: 'frasco',
    manoDeObra: '150.00',
    gastosIndirectos: '60.00',
    diasDeVida: 180,
    preparacion: null,
    rendimientoNormal: null,
    productos: [],
    renglones: [
      {
        nombre: 'Fresa',
        veces: 1,
        seEligeAlVender: false,
        sePuedeQuitar: false,
        esBase: false,
        articulos: [{ articuloId: 'fresa', cantidad: '60', unidadId: 'lb', mermaPorcentaje: '20', principal: true }],
      },
    ],
  },
  ...cambios,
});

let doble: ReturnType<typeof dependenciasDeRecetasEnMemoria>;
beforeEach(() => {
  doble = dependenciasDeRecetasEnMemoria();
});

const crear = (cambios: Partial<SolicitudDeReceta> = {}, vista = conCostos) =>
  new CrearReceta(doble.dependencias).ejecutar(operador, { solicitud: solicitud(cambios), vista });

const publicar = (recetaId: string, vigenteDesde = '2026-03-28') =>
  new PublicarVersion(doble.dependencias).ejecutar(operador, { recetaId, vigenteDesde, vista: conCostos });

describe('crear y publicar una receta', () => {
  it('nace como borrador y publicarla deja rastro', async () => {
    const creada = await crear();
    expect(creada.versiones).toMatchObject([{ numero: 1, estado: 'borrador', manoDeObra: '150.00' }]);

    const publicada = await publicar(creada.id);

    expect(publicada.versiones).toMatchObject([{ estado: 'publicada', vigenteDesde: '2026-03-28' }]);
    expect(doble.auditoria.acciones()).toEqual(['produccion.recetas:publicar']);
    expect(doble.inventario.marcas).toEqual([]);
  });

  it('lo que se hace al vender deja de llevar existencia, y sin Ventas no se ofrece', async () => {
    const creada = await crear({ seHace: 'al_vender' });
    await publicar(creada.id);
    expect(doble.inventario.marcas).toEqual([['mermelada', false]]);

    doble.ventas.activas = false;
    await expect(crear({ seHace: 'al_vender', articuloId: 'split' })).rejects.toMatchObject({
      codigo: 'al_vender_no_disponible',
    });
  });

  it('no publica un círculo ni algo hecho al vender dentro de otra', async () => {
    const creada = await crear();
    doble.repositorio.grafoDevuelto = new Map([['fresa', ['mermelada']]]);
    await expect(publicar(creada.id)).rejects.toMatchObject({ codigo: 'receta_circular' });

    doble.repositorio.grafoDevuelto = new Map();
    doble.repositorio.alVender = ['fresa'];
    await expect(publicar(creada.id)).rejects.toMatchObject({ codigo: 'receta_al_vender_dentro_de_otra' });
  });

  it('rechaza la cantidad que en la unidad base da cero', async () => {
    const diminuta = solicitud().version;
    diminuta.renglones[0]!.articulos[0]!.cantidad = '0.0001';
    diminuta.renglones[0]!.articulos[0]!.mermaPorcentaje = '0';
    doble.inventario.medir = async (_o, renglones) =>
      renglones.map(({ articuloId }) => ({
        ...{ articuloId, unidadBaseId: 'base', manejaLotes: false, manejaVencimiento: false, hayExistencia: false },
        ...{ cantidadBase: '0.0000', costoUnitario: '0', masaEnLibras: null },
      }));

    await expect(crear({ version: diminuta })).rejects.toMatchObject({ codigo: 'ingrediente_muy_pequeno' });
  });
});

describe('cambios, costos y bajas', () => {
  it('sin ver costos no se escriben sueldos ni gas, y al guardar quedan los de antes', async () => {
    await expect(crear({}, sinCostos)).rejects.toMatchObject({ codigo: 'sin_permiso' });
    const creada = await crear();
    const sinMontos = { ...solicitud().version, manoDeObra: '0', gastosIndirectos: '0' };

    const guardada = await new GuardarBorrador(doble.dependencias).ejecutar(operador, {
      recetaId: creada.id,
      solicitud: solicitud({ version: sinMontos }),
      vista: sinCostos,
    });

    expect(guardada.versiones[0]).not.toHaveProperty('manoDeObra');
    expect([...doble.repositorio.escritas.values()]).toMatchObject([{ manoDeObra: '150.00', numero: 1 }]);
  });

  it('con algo publicado ya no cambia el producto, y el borrador nuevo lleva el número siguiente', async () => {
    const creada = await crear();
    await publicar(creada.id);
    const guardar = new GuardarBorrador(doble.dependencias);
    const pedido = { recetaId: creada.id, vista: conCostos };

    await expect(
      guardar.ejecutar(operador, { ...pedido, solicitud: solicitud({ articuloId: 'otro' }) }),
    ).rejects.toMatchObject({ codigo: 'version_publicada' });
    const conBorrador = await guardar.ejecutar(operador, { ...pedido, solicitud: solicitud() });

    expect(conBorrador.versiones.map((v) => [v.numero, v.estado])).toEqual([
      [2, 'borrador'],
      [1, 'publicada'],
    ]);
  });

  it('inactivar y reactivar devuelven y quitan la existencia, con rastro', async () => {
    const creada = await crear({ seHace: 'al_vender' });
    await publicar(creada.id);
    const estado = new CambiarEstadoDeReceta(doble.dependencias);

    await estado.ejecutar(operador, { recetaId: creada.id, activa: false, vista: conCostos });
    await estado.ejecutar(operador, { recetaId: creada.id, activa: true, vista: conCostos });

    expect(doble.inventario.marcas.map(([, lleva]) => lleva)).toEqual([false, true, false]);
    expect(doble.auditoria.acciones().slice(1)).toEqual([
      'produccion.recetas:inactivar',
      'produccion.recetas:reactivar',
    ]);
  });

  it('cambiar la forma inactiva la receta y deja una copia en borrador', async () => {
    const creada = await crear();
    await publicar(creada.id);

    const { receta, avisos } = await new CambiarFormaDeReceta(doble.dependencias).ejecutar(operador, {
      recetaId: creada.id,
      vista: conCostos,
      puedeEditarProductos: true,
    });

    expect(receta).toMatchObject({ seHace: 'al_vender', copiadaDeId: creada.id, activa: true });
    expect(receta.versiones).toMatchObject([{ numero: 1, estado: 'borrador', manoDeObra: '150.00' }]);
    expect(doble.repositorio.recetas.get(creada.id)?.activa).toBe(false);
    expect(doble.auditoria.acciones()).toContain('produccion.recetas:inactivar');
    expect(avisos).toEqual([]);
  });

  it('al cambiar la forma cambia el producto de Ventas y, sin poder editarlo, avisa que falta', async () => {
    const cambiar = new CambiarFormaDeReceta(doble.dependencias);
    doble.ventas.productos = ['Licuado'];
    const creada = await crear();
    await publicar(creada.id);

    const sin = await cambiar.ejecutar(operador, {
      ...{ recetaId: creada.id, vista: conCostos, puedeEditarProductos: false },
    });

    expect(doble.ventas.cambios).toMatchObject([{ descarga: 'receta', aplicar: false }]);
    expect(sin.avisos).toEqual(['Falta cambiar en Productos cómo se descarga «Licuado».']);
  });

  it('eliminar deja la receta como estaba en la auditoría', async () => {
    const creada = await crear();

    await new EliminarReceta(doble.dependencias).ejecutar(operador, creada.id);

    expect(doble.repositorio.recetas.size).toBe(0);
    expect(doble.auditoria.entradas).toMatchObject([{ accion: 'eliminar', anterior: { nombre: 'Mermelada' } }]);
  });
});
