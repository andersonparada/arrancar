import { and, eq, inArray } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { proveedores } from '../../../terceros/infraestructura/persistencia/proveedores.tablas.js';
import { NIT_CONSUMIDOR_FINAL, terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type { ProveedoresDeLaBandeja } from '../../aplicacion/puertos/puertos-de-cheques-anulados.js';

/** Sin NIT es vacío o «CF» (consumidor final), igual que en los saldos por NIT. */
const tieneNitReal = (nit: string | null): boolean => {
  const limpio = nit?.trim().toUpperCase() ?? '';
  return limpio !== '' && limpio !== NIT_CONSUMIDOR_FINAL;
};

/** Las tablas tienen seguridad por cuenta (RLS): solo se ven los proveedores de la cuenta activa. */
export class ProveedoresDeLaBandejaDrizzle implements ProveedoresDeLaBandeja {
  async datosDe(proveedorId: string): Promise<{ tieneNit: boolean } | null> {
    const [fila] = await transaccionEnCurso()
      .select({ nit: terceros.nit })
      .from(proveedores)
      .innerJoin(terceros, eq(terceros.id, proveedores.terceroId))
      .where(and(eq(proveedores.id, proveedorId), eq(proveedores.activo, true), eq(terceros.activo, true)));
    return fila ? { tieneNit: tieneNitReal(fila.nit) } : null;
  }

  async nombres(proveedorIds: readonly string[]): Promise<Map<string, string>> {
    if (proveedorIds.length === 0) return new Map();
    const filas = await transaccionEnCurso()
      .select({ id: proveedores.id, nombre: terceros.nombreMostrar })
      .from(proveedores)
      .innerJoin(terceros, eq(terceros.id, proveedores.terceroId))
      .where(inArray(proveedores.id, [...proveedorIds]));
    return new Map(filas.map(({ id, nombre }) => [id, nombre]));
  }
}
