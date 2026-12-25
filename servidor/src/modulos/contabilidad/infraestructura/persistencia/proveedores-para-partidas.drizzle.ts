import { inArray } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { clientes } from '../../../terceros/infraestructura/persistencia/clientes.tablas.js';
import { proveedores } from '../../../terceros/infraestructura/persistencia/proveedores.tablas.js';
import type { DatosDeProveedor, ProveedoresParaPartidas } from '../../aplicacion/puertos/puertos-de-hechos.js';

/** Los proveedores y los clientes son de la cuenta (RLS por cuenta, la que fija la transacción de la empresa activa). */
export class ProveedoresParaPartidasDrizzle implements ProveedoresParaPartidas {
  async de(ids: readonly string[]): Promise<Map<string, DatosDeProveedor>> {
    if (ids.length === 0) return new Map();
    const filas = await transaccionEnCurso()
      .select({ id: proveedores.id, terceroId: proveedores.terceroId, categoriaId: proveedores.categoriaId })
      .from(proveedores)
      .where(inArray(proveedores.id, [...ids]));
    return new Map(filas.map((fila) => [fila.id, { terceroId: fila.terceroId, categoriaId: fila.categoriaId }]));
  }

  async tercerosDeClientes(ids: readonly string[]): Promise<Map<string, string>> {
    if (ids.length === 0) return new Map();
    const filas = await transaccionEnCurso()
      .select({ id: clientes.id, terceroId: clientes.terceroId })
      .from(clientes)
      .where(inArray(clientes.id, [...ids]));
    return new Map(filas.map((fila) => [fila.id, fila.terceroId]));
  }
}
