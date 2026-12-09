import { eq } from 'drizzle-orm';
import type { PgColumn, PgTable } from 'drizzle-orm/pg-core';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';
import type { ReferenciasDePresupuesto } from '../../aplicacion/puertos/presupuesto.js';
import { rubros } from './rubros.tablas.js';
import { tiposDeLabor } from './tipos-de-labor.tablas.js';

async function existe(tabla: PgTable & { id: PgColumn }, id: string): Promise<boolean> {
  const [fila] = await transaccionEnCurso().select({ id: tabla.id }).from(tabla).where(eq(tabla.id, id)).limit(1);
  return fila !== undefined;
}

/** Lo que el presupuesto nombra, buscado por la RLS de la empresa. */
export class ReferenciasDePresupuestoDrizzle implements ReferenciasDePresupuesto {
  rubroExiste(rubroId: string): Promise<boolean> {
    return existe(rubros, rubroId);
  }

  tipoDeLaborExiste(tipoDeLaborId: string): Promise<boolean> {
    return existe(tiposDeLabor, tipoDeLaborId);
  }

  articuloExiste(articuloId: string): Promise<boolean> {
    return existe(articulos, articuloId);
  }
}
