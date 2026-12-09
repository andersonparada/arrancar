import { and, asc, eq, isNull, sql } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import type { AnimalDelLoteDto, FichaDeLoteDto, LoteDto } from '../../aplicacion/dto/lote.dto.js';
import type { ConsultasLotes, FiltroDeLotes } from '../../aplicacion/puertos/consultas-lotes.js';
import { animales } from './animales.tablas.js';
import { lotes } from './lotes.tablas.js';
import { animalesEnLotes } from './pertenencias-a-lotes.tablas.js';

/** Lo que ve la lista: el lote con el nombre de su finca y las cabezas que tiene hoy. */
const columnas = {
  id: lotes.id,
  codigo: lotes.codigo,
  nombre: lotes.nombre,
  localidadId: lotes.localidadId,
  localidadNombre: localidades.nombre,
  especie: lotes.especie,
  finalidad: lotes.finalidad,
  fechaDeInicio: lotes.fechaDeInicio,
  pesoMetaKg: lotes.pesoMetaKg,
  gdpMetaKg: lotes.gdpMetaKg,
  fechaObjetivo: lotes.fechaObjetivo,
  estado: lotes.estado,
  fechaDeCierre: lotes.fechaDeCierre,
  observaciones: lotes.observaciones,
  cabezas: sql<number>`(
    select count(*)::int from ganaderia.animales_en_lotes p
    where p.lote_id = ${lotes.id} and p.hasta is null
  )`,
};

export class ConsultasLotesDrizzle implements ConsultasLotes {
  async listar(filtro: FiltroDeLotes = {}): Promise<LoteDto[]> {
    const { localidadId, estado } = filtro;
    return this.consulta()
      .where(
        and(
          localidadId ? eq(lotes.localidadId, localidadId) : undefined,
          estado ? eq(lotes.estado, estado) : undefined,
        ),
      )
      .orderBy(asc(lotes.nombre), asc(lotes.id));
  }

  async obtener(loteId: string): Promise<LoteDto> {
    const [fila] = await this.consulta().where(eq(lotes.id, loteId));
    if (!fila) throw new RecursoNoEncontrado('El lote');
    return fila;
  }

  async ficha(loteId: string): Promise<FichaDeLoteDto> {
    return { ...(await this.obtener(loteId)), animales: await this.animalesDe(loteId) };
  }

  private animalesDe(loteId: string): Promise<AnimalDelLoteDto[]> {
    return transaccionEnCurso()
      .select({
        id: animales.id,
        arete: animales.arete,
        nombre: animales.nombre,
        categoria: animales.categoria,
        desde: animalesEnLotes.desde,
      })
      .from(animalesEnLotes)
      .innerJoin(animales, eq(animales.id, animalesEnLotes.animalId))
      .where(and(eq(animalesEnLotes.loteId, loteId), isNull(animalesEnLotes.hasta)))
      .orderBy(sql`${animales.arete} asc nulls last`, asc(animales.id));
  }

  private consulta() {
    return transaccionEnCurso()
      .select(columnas)
      .from(lotes)
      .innerJoin(localidades, eq(localidades.id, lotes.localidadId));
  }
}
