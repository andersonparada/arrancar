import { eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ArticuloYSuExistencia, ExistenciaDeArticulos } from '../../aplicacion/puertos/existencia-de-articulos.js';
import { articulos } from './articulos.tablas.js';

export class ExistenciaDeArticulosDrizzle implements ExistenciaDeArticulos {
  async obtener(articuloId: string): Promise<ArticuloYSuExistencia | null> {
    const [fila] = await transaccionEnCurso()
      .select({
        id: articulos.id,
        codigo: articulos.codigo,
        nombre: articulos.nombre,
        llevaExistencia: articulos.llevaExistencia,
      })
      .from(articulos)
      .where(eq(articulos.id, articuloId));
    return fila ?? null;
  }

  async marcar(articuloId: string, llevaExistencia: boolean): Promise<void> {
    await transaccionEnCurso().update(articulos).set({ llevaExistencia }).where(eq(articulos.id, articuloId));
  }
}
