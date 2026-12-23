import { eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import type { ReferenciasDeAsignaciones } from '../../aplicacion/puertos/asignaciones.js';
import { unidades } from '../../../inventarios/infraestructura/persistencia/unidades.tablas.js';
import type { UnidadDeArticulo } from '../../dominio/reglas-de-articulo-de-renta.js';
import { rubros } from './rubros.tablas.js';

/** Lo que una asignación comprueba de otros registros, buscado por la RLS de la empresa. */
export class ReferenciasDeAsignacionesDrizzle implements ReferenciasDeAsignaciones {
  async rubroActivo(rubroId: string): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ activo: rubros.activo })
      .from(rubros)
      .where(eq(rubros.id, rubroId));
    return fila?.activo === true;
  }

  async localidadVisible(localidadId: string): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ id: localidades.id })
      .from(localidades)
      .where(eq(localidades.id, localidadId));
    return fila !== undefined;
  }

  async articuloExiste(articuloId: string): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ id: articulos.id })
      .from(articulos)
      .where(eq(articulos.id, articuloId));
    return fila !== undefined;
  }

  async unidadDelArticulo(articuloId: string): Promise<UnidadDeArticulo | null> {
    const [fila] = await transaccionEnCurso()
      .select({ id: unidades.id, nombre: unidades.nombre, simbolo: unidades.simbolo })
      .from(articulos)
      .innerJoin(unidades, eq(articulos.unidadBaseId, unidades.id))
      .where(eq(articulos.id, articuloId));
    return fila ?? null;
  }
}
