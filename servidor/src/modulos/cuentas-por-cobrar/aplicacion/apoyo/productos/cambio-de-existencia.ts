import type { Producto } from '../../../dominio/producto.js';
import type { ControlDeExistencias } from '../../puertos/control-de-existencias.js';
import type { DependenciasDeProductos } from './dependencias-de-productos.js';

export interface DependenciasDeCambioDeExistencia extends DependenciasDeProductos {
  control: ControlDeExistencias;
}

/**
 * Cambia lo que un producto descarga y lo deja en la auditoría (`corregir`, con el antes y el después). Es la única
 * forma de cambiar el tipo de un producto con ventas (§24.2).
 */
export async function cambiarLoQueDescarga(
  { repositorio, consultas, auditoria }: DependenciasDeProductos,
  producto: Producto,
  cambiar: (producto: Producto) => void,
) {
  const id = producto.id.valor;
  const antes = await consultas.obtener(id);
  cambiar(producto);
  await repositorio.guardar(producto);
  const despues = await consultas.obtener(id);
  await auditoria.registrar({
    recurso: 'cuentas-por-cobrar.productos',
    registroId: id,
    accion: 'corregir',
    anterior: { antes, despues },
  });
  return despues;
}
