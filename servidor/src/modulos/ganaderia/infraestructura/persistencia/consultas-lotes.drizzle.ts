import { and, asc, eq, isNull, sql } from 'drizzle-orm';
import { enSql } from '../../../core/base-datos/restricciones.js';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import type { AnimalDelLoteDto, FichaDeLoteDto, LoteDto } from '../../aplicacion/dto/lote.dto.js';
import type { ConsultasLotes, FiltroDeLotes } from '../../aplicacion/puertos/consultas-lotes.js';
import { TIPOS_DE_ENTRADA } from '../../dominio/movimiento-de-lote.js';
import { animales } from './animales.tablas.js';
import { instalaciones } from './instalaciones.tablas.js';
import { lotes } from './lotes.tablas.js';
import { cabezasEnInstalacion } from './ocupacion-de-instalaciones.js';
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
  manejo: lotes.manejo,
  propiedad: lotes.propiedad,
  propietarioId: lotes.propietarioId,
  propietario: lotes.propietario,
  porcentajePropio: lotes.porcentajePropio,
  lineaGenetica: lotes.lineaGenetica,
  instalacionId: lotes.instalacionId,
  instalacionNombre: instalaciones.nombre,
  cabezas: sql<number>`(case when ${lotes.manejo} = 'por_cabezas' then (
    select coalesce(sum(case when m.tipo in (${enSql(TIPOS_DE_ENTRADA)}) then m.cabezas else -m.cabezas end), 0)::int
    from ganaderia.movimientos_de_lote m where m.lote_id = ${lotes.id} and m.estado = 'vigente'
  ) else (
    select count(*)::int from ganaderia.animales_en_lotes p
    where p.lote_id = ${lotes.id} and p.hasta is null
  ) end)`,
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
    const lote = await this.obtener(loteId);
    const instalacion = await this.instalacionDe(lote.instalacionId);
    return { ...lote, instalacion, animales: await this.animalesDe(loteId), saldos: await this.saldosDe(loteId) };
  }

  private async instalacionDe(instalacionId: string | null): Promise<FichaDeLoteDto['instalacion']> {
    if (instalacionId === null) return null;
    const [fila] = await transaccionEnCurso()
      .select({ capacidad: instalaciones.capacidad, cabezas: cabezasEnInstalacion(instalaciones.id) })
      .from(instalaciones)
      .innerJoin(localidades, eq(localidades.id, instalaciones.localidadId))
      .where(eq(instalaciones.id, instalacionId));
    return fila ?? null;
  }

  private async saldosDe(loteId: string): Promise<FichaDeLoteDto['saldos']> {
    const signo = sql`case when m.tipo in (${enSql(TIPOS_DE_ENTRADA)}) then m.cabezas else -m.cabezas end`;
    const { rows } = await transaccionEnCurso().execute<{ categoria: string; cabezas: number }>(sql`
      select m.categoria, sum(${signo})::int as cabezas from ganaderia.movimientos_de_lote m
       where m.lote_id = ${loteId} and m.estado = 'vigente'
       group by 1 having sum(${signo}) <> 0 order by 1`);
    return rows;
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
      .innerJoin(localidades, eq(localidades.id, lotes.localidadId))
      .leftJoin(instalaciones, eq(instalaciones.id, lotes.instalacionId));
  }
}
