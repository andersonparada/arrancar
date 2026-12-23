import { and, asc, avg, count, eq, isNotNull, isNull, lte, gte, or, sql, type SQL } from 'drizzle-orm';
import type { AnyPgColumn } from 'drizzle-orm/pg-core';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { parcelas } from '../../../parcelas/infraestructura/persistencia/parcelas.tablas.js';
import type { FilaDePotrero } from '../../aplicacion/dto/potrero.dto.js';
import type { ConsultasPotreros } from '../../aplicacion/puertos/consultas-potreros.js';
import type { GrupoDeAnimales } from '../../dominio/carga-animal.js';
import { animales } from './animales.tablas.js';
import { categoriasDeAnimales, ubicaciones } from './historiales-de-animales.tablas.js';
import { pesajes } from './pesajes.tablas.js';
import { potreros } from './potreros.tablas.js';
import { parcelasDePastoreo } from './parcelas-de-pastoreo.js';

const columnas = {
  parcelaId: parcelas.id,
  codigo: parcelas.codigo,
  nombre: parcelas.nombre,
  activo: parcelas.activo,
  localidadId: parcelas.localidadId,
  localidadNombre: localidades.nombre,
  superficieUtilM2: parcelas.superficieUtilM2,
  tipoDePasto: potreros.tipoDePasto,
  fuenteDeAgua: potreros.fuenteDeAgua,
  capacidadUa: potreros.capacidadUa,
  diasDeDescanso: potreros.diasDeDescanso,
  observaciones: potreros.observaciones,
};

/** El período de la ubicación o de la categoría cubre el día. */
const vigenteEn = (desde: AnyPgColumn, hasta: AnyPgColumn, fecha: string) =>
  and(lte(desde, fecha), or(isNull(hasta), gte(hasta, fecha)));

/** El peso del último pesaje del animal (hasta `fecha`, si se dice); nulo si nunca se pesó (§3.5). */
const ultimoPesoDelAnimal = (fecha?: string): SQL<string | null> => {
  const hasta = fecha ? sql` and ${pesajes.fecha} <= ${fecha}` : sql``;
  return sql<
    string | null
  >`(select ${pesajes.pesoKg} from ${pesajes} where ${pesajes.animalId} = ${animales.id}${hasta} order by ${pesajes.fecha} desc limit 1)`;
};

/** Los animales de una categoría que se pesaron cuentan con su peso promedio; los demás, con el típico de la categoría. */
const conPeso = <Fila extends { pesoKg: string | null }>(
  filas: Fila[],
): (Omit<Fila, 'pesoKg'> & { pesoKg: number | null })[] =>
  filas.map(({ pesoKg, ...resto }) => ({ ...resto, pesoKg: pesoKg === null ? null : Number(pesoKg) }));

/** Lee las parcelas con su parte ganadera y los animales que tienen; la seguridad (RLS) limita lo que ve cada quien. */
export class ConsultasPotrerosDrizzle implements ConsultasPotreros {
  listar(): Promise<FilaDePotrero[]> {
    return this.consulta().orderBy(asc(parcelas.codigo));
  }

  parcelasDePastoreo(fecha: string): Promise<Set<string>> {
    return parcelasDePastoreo(fecha);
  }

  async obtener(parcelaId: string): Promise<FilaDePotrero> {
    const [fila] = await this.consulta().where(eq(parcelas.id, parcelaId));
    if (!fila) throw new RecursoNoEncontrado('El potrero');
    return fila;
  }

  async gruposActuales(parcelaId?: string): Promise<Map<string, GrupoDeAnimales[]>> {
    const filas = await transaccionEnCurso()
      .select({
        parcelaId: animales.parcelaId,
        especie: animales.especie,
        categoria: animales.categoria,
        cabezas: count(),
        pesoKg: avg(ultimoPesoDelAnimal()),
      })
      .from(animales)
      .where(
        and(
          eq(animales.estado, 'en_hato'),
          parcelaId ? eq(animales.parcelaId, parcelaId) : isNotNull(animales.parcelaId),
        ),
      )
      .groupBy(animales.parcelaId, animales.especie, animales.categoria, sql`${ultimoPesoDelAnimal()} is not null`);
    return conPeso(filas).reduce((porParcela, { parcelaId: id, ...grupo }) => {
      porParcela.set(id!, [...(porParcela.get(id!) ?? []), grupo]);
      return porParcela;
    }, new Map<string, GrupoDeAnimales[]>());
  }

  async gruposEnFecha(parcelaId: string, fecha: string): Promise<GrupoDeAnimales[]> {
    const ultimoPeso = ultimoPesoDelAnimal(fecha);
    const filas = await transaccionEnCurso()
      .select({
        especie: animales.especie,
        categoria: categoriasDeAnimales.categoria,
        cabezas: count(),
        pesoKg: avg(ultimoPeso),
      })
      .from(ubicaciones)
      .innerJoin(animales, eq(animales.id, ubicaciones.animalId))
      .innerJoin(
        categoriasDeAnimales,
        and(
          eq(categoriasDeAnimales.animalId, ubicaciones.animalId),
          vigenteEn(categoriasDeAnimales.desde, categoriasDeAnimales.hasta, fecha),
        ),
      )
      .where(and(eq(ubicaciones.parcelaId, parcelaId), vigenteEn(ubicaciones.desde, ubicaciones.hasta, fecha)))
      .groupBy(animales.especie, categoriasDeAnimales.categoria, sql`${ultimoPeso} is not null`);
    return conPeso(filas);
  }

  async hayAnimalesDesde(parcelaId: string, fecha: string): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ hay: sql<number>`1` })
      .from(ubicaciones)
      .where(and(eq(ubicaciones.parcelaId, parcelaId), or(isNull(ubicaciones.hasta), gte(ubicaciones.hasta, fecha))))
      .limit(1);
    return fila !== undefined;
  }

  async tuvoAnimales(parcelaId: string): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ hay: sql<number>`1` })
      .from(ubicaciones)
      .where(eq(ubicaciones.parcelaId, parcelaId))
      .limit(1);
    return fila !== undefined;
  }

  private consulta() {
    return transaccionEnCurso()
      .select(columnas)
      .from(parcelas)
      .innerJoin(localidades, eq(localidades.id, parcelas.localidadId))
      .leftJoin(potreros, and(eq(potreros.parcelaId, parcelas.id), eq(potreros.empresaId, parcelas.empresaId)));
  }
}
