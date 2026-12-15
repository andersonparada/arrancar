import { eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import type { ReferenciasDeAsignaciones } from '../../aplicacion/puertos/asignaciones.js';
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
}
