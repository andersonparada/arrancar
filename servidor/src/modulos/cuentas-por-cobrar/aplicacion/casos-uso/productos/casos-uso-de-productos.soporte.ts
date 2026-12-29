import { randomUUID } from 'node:crypto';
import { AuditoriaEnMemoria, operadorDePrueba } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import {
  ProductosEnMemoria,
  ReferenciasDeProductoEnMemoria,
  ModulosDeProductosFijos,
  RecetasAlMomentoFijas,
} from '../../../pruebas/dobles-de-productos.js';
import { PermisosEnMemoria } from '../../../pruebas/dobles-de-autorizaciones.js';
import { ControlDeExistenciasEnMemoria } from '../../../pruebas/dobles-de-descarga.js';
import type { SolicitudDeProducto } from '../../dto/producto.dto.js';
import { ActualizarProducto } from './actualizar-producto.js';
import { CrearProducto } from './crear-producto.js';
import { EliminarProducto } from './eliminar-producto.js';
import { ListarProductos } from './listar-productos.js';
import { ObtenerProducto } from './obtener-producto.js';
import { VenderSinControlDeExistencia } from './vender-sin-control.js';
import { VincularArticulo } from './vincular-articulo.js';
import { guardiaDePrueba } from '../../funciones/dobles-de-funciones.soporte.js';

export const operador = operadorDePrueba();
export const ARTICULO = randomUUID();
export const TERMINADO = randomUUID();

export const servicio = (cambios: Partial<SolicitudDeProducto> = {}): SolicitudDeProducto => ({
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

/** Los casos de uso de productos con sus dobles en memoria, y los dobles para comprobar lo guardado. */
export function casosDeUso() {
  const registros = new ProductosEnMemoria();
  const referencias = new ReferenciasDeProductoEnMemoria(registros);
  referencias.articulos.set(ARTICULO, { id: ARTICULO, tipoDeInventario: 'mercaderia' });
  referencias.articulos.set(TERMINADO, { id: TERMINADO, tipoDeInventario: 'producto_terminado' });
  const auditoria = new AuditoriaEnMemoria();
  const modulos = new ModulosDeProductosFijos();
  const control = new ControlDeExistenciasEnMemoria();
  const permisos = new PermisosEnMemoria();
  const recetasAlMomento = new RecetasAlMomentoFijas();
  const dependencias = {
    guardia: guardiaDePrueba(),
    repositorio: registros,
    consultas: registros,
    referencias,
    auditoria,
    modulos,
    permisosDeUsuario: permisos,
    recetasAlMomento,
  };
  return {
    recetasAlMomento,
    permisos,
    referencias,
    modulos,
    auditoria,
    registros,
    listar: new ListarProductos(dependencias),
    obtener: new ObtenerProducto(dependencias),
    crear: new CrearProducto(dependencias),
    actualizar: new ActualizarProducto(dependencias),
    eliminar: new EliminarProducto(dependencias),
    control,
    venderSinControl: new VenderSinControlDeExistencia({ ...dependencias, control }),
    vincular: new VincularArticulo({ ...dependencias, control }),
  };
}
