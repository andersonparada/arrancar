import { eq, inArray } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';
import type {
  InsumoParaAplicar,
  LaborParaAplicar,
  ReferenciasDeAplicaciones,
} from '../../aplicacion/puertos/aplicaciones.js';
import { datosDeInsumos } from './datos-de-insumos.tablas.js';
import { labores } from './labores.tablas.js';
import { rubros } from './rubros.tablas.js';

/** Lo que una aplicación comprueba de otros registros, buscado por la RLS de la empresa. */
export class ReferenciasDeAplicacionesDrizzle implements ReferenciasDeAplicaciones {
  async labor(laborId: string): Promise<LaborParaAplicar | null> {
    const [fila] = await transaccionEnCurso()
      .select({ cicloId: labores.cicloId, rubroId: labores.rubroId, estado: labores.estado })
      .from(labores)
      .where(eq(labores.id, laborId));
    return fila ?? null;
  }

  async rubroActivo(rubroId: string): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ activo: rubros.activo })
      .from(rubros)
      .where(eq(rubros.id, rubroId));
    return fila?.activo === true;
  }

  async insumos(articuloIds: readonly string[]): Promise<Map<string, InsumoParaAplicar>> {
    if (articuloIds.length === 0) return new Map();
    const filas = await transaccionEnCurso()
      .select({
        id: articulos.id,
        nombre: articulos.nombre,
        tipoDeInventario: articulos.tipoDeInventario,
        diasDeCarencia: datosDeInsumos.diasDeCarencia,
        dosisRecomendada: datosDeInsumos.dosisPorHectarea,
      })
      .from(articulos)
      .leftJoin(datosDeInsumos, eq(datosDeInsumos.articuloId, articulos.id))
      .where(inArray(articulos.id, [...articuloIds]));
    return new Map(filas.map(({ id, ...insumo }) => [id, insumo]));
  }
}
