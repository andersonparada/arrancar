import { and, eq, ne, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ActivoLeido, LectorDeActivosDelInventario } from '../../aplicacion/puertos/consultas-inventarios.js';
import { activos } from './activos.tablas.js';

const columnas = {
  id: activos.id,
  codigo: activos.codigo,
  descripcion: activos.descripcion,
  localidadId: activos.localidadId,
  cantidad: activos.cantidad,
};

/** Lee de `activos` lo que el conteo necesita; la seguridad por empresa (RLS) limita lo que se ve. */
export class LectorDeActivosDelInventarioDrizzle implements LectorDeActivosDelInventario {
  async esperados(localidadId: string | null): Promise<{ activoId: string; cantidad: number }[]> {
    const noDadoDeBaja = ne(activos.estado, 'dado_de_baja');
    const filas = await transaccionEnCurso()
      .select({ activoId: activos.id, cantidad: activos.cantidad })
      .from(activos)
      .where(localidadId ? and(noDadoDeBaja, eq(activos.localidadId, localidadId)) : noDadoDeBaja)
      .orderBy(activos.codigo);
    return filas;
  }

  async buscar(referencia: { activoId?: string; codigo?: string }): Promise<ActivoLeido | null> {
    const { activoId, codigo } = referencia;
    const condicion = activoId ? eq(activos.id, activoId) : sql`upper(${activos.codigo}) = upper(${codigo ?? ''})`;
    const [fila] = await transaccionEnCurso().select(columnas).from(activos).where(condicion).limit(1);
    return fila ?? null;
  }
}
