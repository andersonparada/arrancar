import { eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { clientes } from '../../../terceros/infraestructura/persistencia/clientes.tablas.js';
import { proveedores } from '../../../terceros/infraestructura/persistencia/proveedores.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type { PartesDeCompensacion } from '../../aplicacion/puertos/puertos-de-compensaciones.js';

/** El cliente y el proveedor de un mismo tercero (RLS por cuenta). */
export class PartesDeCompensacionDrizzle implements PartesDeCompensacion {
  async delCliente(clienteId: string) {
    const [fila] = await transaccionEnCurso()
      .select({ terceroId: clientes.terceroId, nombre: terceros.nombreMostrar })
      .from(clientes)
      .innerJoin(terceros, eq(terceros.id, clientes.terceroId))
      .where(eq(clientes.id, clienteId));
    return fila ?? null;
  }

  async terceroDelProveedor(proveedorId: string) {
    const [fila] = await transaccionEnCurso()
      .select({ terceroId: proveedores.terceroId })
      .from(proveedores)
      .where(eq(proveedores.id, proveedorId));
    return fila?.terceroId ?? null;
  }

  async proveedorDelTercero(terceroId: string) {
    const [fila] = await transaccionEnCurso()
      .select({ id: proveedores.id })
      .from(proveedores)
      .where(eq(proveedores.terceroId, terceroId));
    return fila?.id ?? null;
  }
}
