import { and, eq, inArray, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { departamentos } from '../../../empresas/infraestructura/persistencia/departamentos.tablas.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';
import { unidades } from '../../../inventarios/infraestructura/persistencia/unidades.tablas.js';
import { conceptosDeGasto } from '../../../libro-de-compras/infraestructura/persistencia/conceptos-de-gasto.tablas.js';
import { proveedores } from '../../../terceros/infraestructura/persistencia/proveedores.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type { CatalogoDeCompras } from '../../aplicacion/puertos/catalogo-de-compras.js';

type ConActivo = typeof conceptosDeGasto | typeof articulos | typeof unidades;

async function activosDe(tabla: ConActivo, ids: readonly string[]): Promise<Set<string>> {
  const filas = await transaccionEnCurso()
    .select({ id: tabla.id })
    .from(tabla)
    .where(and(inArray(tabla.id, [...ids]), eq(tabla.activo, true)));
  return new Set(filas.map((fila) => fila.id));
}

/** Las tablas tienen seguridad por empresa (RLS), y los proveedores, por cuenta. */
export class CatalogoDeComprasDrizzle implements CatalogoDeCompras {
  async proveedor(id: string): Promise<{ activo: boolean } | null> {
    const [fila] = await transaccionEnCurso()
      .select({ activo: sql<boolean>`${proveedores.activo} and ${terceros.activo}` })
      .from(proveedores)
      .innerJoin(terceros, eq(terceros.id, proveedores.terceroId))
      .where(eq(proveedores.id, id));
    return fila ?? null;
  }

  conceptosActivos(ids: readonly string[]): Promise<Set<string>> {
    return activosDe(conceptosDeGasto, ids);
  }

  articulosActivos(ids: readonly string[]): Promise<Set<string>> {
    return activosDe(articulos, ids);
  }

  unidadesActivas(ids: readonly string[]): Promise<Set<string>> {
    return activosDe(unidades, ids);
  }

  async localidadExiste(id: string): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .select({ id: localidades.id })
      .from(localidades)
      .where(eq(localidades.id, id));
    return filas.length > 0;
  }

  async departamentoExiste(id: string): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .select({ id: departamentos.id })
      .from(departamentos)
      .where(eq(departamentos.id, id));
    return filas.length > 0;
  }

  async empresaUsaLocalidades(): Promise<boolean> {
    const { rows } = await transaccionEnCurso().execute<{ usa: boolean }>(
      sql`select compras.la_empresa_usa_localidades() as usa`,
    );
    return rows[0]?.usa ?? false;
  }
}
