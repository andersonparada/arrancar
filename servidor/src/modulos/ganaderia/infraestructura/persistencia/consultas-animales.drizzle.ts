import { and, asc, count, desc, eq, ilike, isNull, ne, or, sql, type SQL } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { parcelas } from '../../../parcelas/infraestructura/persistencia/parcelas.tablas.js';
import type {
  AnimalAnteriorDto,
  AnimalDto,
  CabezasPorCategoriaDto,
  FichaDeAnimalDto,
  FiltroDeAnimales,
} from '../../aplicacion/dto/animal.dto.js';
import type { ConsultasAnimales } from '../../aplicacion/puertos/consultas-animales.js';
import { animales } from './animales.tablas.js';
import { areteONombre } from './arete-o-nombre.js';
import { historialesDeLaFicha } from './historiales-de-la-ficha.drizzle.js';
import { propiedadesDeAnimales } from './historiales-de-animales.tablas.js';
import { fierros } from './fierros.tablas.js';
import { fierrosDeAnimales } from './identificacion-de-animales.tablas.js';
import { lotes } from './lotes.tablas.js';
import { razas } from './razas.tablas.js';

const madre = alias(animales, 'madre');
const padre = alias(animales, 'padre');
const propiedadVigente = alias(propiedadesDeAnimales, 'propiedad_vigente');

/** Lo que ve la lista del hato: el animal con los nombres de lo que referencia. */
const columnas = {
  id: animales.id,
  arete: animales.arete,
  diio: animales.diio,
  nombre: animales.nombre,
  especie: animales.especie,
  sexo: animales.sexo,
  castrado: animales.castrado,
  razaId: animales.razaId,
  razaNombre: razas.nombre,
  detalleDeRaza: animales.detalleDeRaza,
  fechaDeNacimiento: animales.fechaDeNacimiento,
  nacimientoEstimado: animales.nacimientoEstimado,
  madreId: animales.madreId,
  madreArete: areteONombre(madre),
  padreId: animales.padreId,
  padreArete: areteONombre(padre),
  padreExterno: animales.padreExterno,
  proposito: animales.proposito,
  categoria: animales.categoria,
  localidadId: animales.localidadId,
  localidadNombre: localidades.nombre,
  parcelaId: animales.parcelaId,
  parcelaNombre: parcelas.nombre,
  loteId: animales.loteId,
  loteNombre: lotes.nombre,
  origen: animales.origen,
  propiedad: animales.propiedad,
  propietario: propiedadVigente.propietario,
  porcentajePropio: propiedadVigente.porcentajePropio,
  fechaDeAlta: animales.fechaDeAlta,
  detalleDeOrigen: animales.detalleDeOrigen,
  registroGenealogico: animales.registroGenealogico,
  estado: animales.estado,
  observaciones: animales.observaciones,
};

/** El texto del buscador sin los comodines de `like`: lo escrito se busca tal cual. */
const patronDeBusqueda = (texto: string) => `%${texto.replace(/[\\%_]/g, '\\$&')}%`;

function busquedaDeTexto(texto: string | undefined): SQL | undefined {
  if (!texto) return undefined;
  const patron = patronDeBusqueda(texto);
  return or(ilike(animales.arete, patron), ilike(animales.diio, patron), ilike(animales.nombre, patron));
}

/** Con texto, el animal cuyo arete o DIIO es exactamente lo escrito va primero: no queda fuera de una página corta. */
function ordenDe(texto: string | undefined): SQL[] {
  const base = [sql`${animales.arete} asc nulls last`, asc(animales.nombre), asc(animales.id)];
  if (!texto) return base;
  const exacto = sql`coalesce(lower(${animales.arete}) = lower(${texto}) or lower(${animales.diio}) = lower(${texto}), false) desc`;
  return [exacto, ...base];
}

function condicionesDe(filtro: FiltroDeAnimales): (SQL | undefined)[] {
  const { texto, localidadId, parcelaId, loteId, especie, categoria, propiedad, estado } = filtro;
  return [
    busquedaDeTexto(texto),
    localidadId ? eq(animales.localidadId, localidadId) : undefined,
    parcelaId ? eq(animales.parcelaId, parcelaId) : undefined,
    loteId ? eq(animales.loteId, loteId) : undefined,
    especie ? eq(animales.especie, especie) : undefined,
    categoria ? eq(animales.categoria, categoria) : undefined,
    propiedad ? eq(animales.propiedad, propiedad) : undefined,
    estado ? eq(animales.estado, estado) : undefined,
  ];
}

export class ConsultasAnimalesDrizzle implements ConsultasAnimales {
  async listar(filtro: FiltroDeAnimales): Promise<AnimalDto[]> {
    const consulta = this.consulta()
      .where(and(...condicionesDe(filtro)))
      .orderBy(...ordenDe(filtro.texto))
      .$dynamic();
    if (filtro.limite === undefined) return consulta;
    return consulta.limit(filtro.limite).offset(filtro.desplazamiento ?? 0);
  }

  async cabezasPorCategoria(filtro: FiltroDeAnimales): Promise<CabezasPorCategoriaDto[]> {
    return transaccionEnCurso()
      .select({ categoria: animales.categoria, cantidad: count() })
      .from(animales)
      .where(and(...condicionesDe(filtro)))
      .groupBy(animales.categoria)
      .orderBy(asc(animales.categoria));
  }

  async obtener(animalId: string): Promise<AnimalDto> {
    const [fila] = await this.consulta().where(eq(animales.id, animalId));
    if (!fila) throw new RecursoNoEncontrado('El animal');
    return fila;
  }

  async ficha(animalId: string): Promise<FichaDeAnimalDto> {
    return { ...(await this.obtener(animalId)), ...(await historialesDeLaFicha(animalId)) };
  }

  async fierrosMasRecientes(): Promise<Record<string, string>> {
    const filas = await transaccionEnCurso()
      .selectDistinctOn([fierrosDeAnimales.animalId], {
        animalId: fierrosDeAnimales.animalId,
        nombre: sql<string>`coalesce(${fierros.nombre}, ${fierrosDeAnimales.fierroAjeno})`,
      })
      .from(fierrosDeAnimales)
      .leftJoin(fierros, eq(fierros.id, fierrosDeAnimales.fierroId))
      .orderBy(fierrosDeAnimales.animalId, desc(fierrosDeAnimales.fecha));
    return Object.fromEntries(filas.map(({ animalId, nombre }) => [animalId, nombre]));
  }

  async animalesAnterioresConDiio(diio: string): Promise<AnimalAnteriorDto[]> {
    return transaccionEnCurso()
      .select({ id: animales.id, arete: animales.arete, estado: animales.estado })
      .from(animales)
      .where(and(eq(animales.diio, diio), ne(animales.estado, 'en_hato')));
  }

  private consulta() {
    return transaccionEnCurso()
      .select(columnas)
      .from(animales)
      .innerJoin(localidades, eq(localidades.id, animales.localidadId))
      .leftJoin(razas, eq(razas.id, animales.razaId))
      .leftJoin(parcelas, eq(parcelas.id, animales.parcelaId))
      .leftJoin(lotes, eq(lotes.id, animales.loteId))
      .leftJoin(madre, eq(madre.id, animales.madreId))
      .leftJoin(padre, eq(padre.id, animales.padreId))
      .leftJoin(propiedadVigente, and(eq(propiedadVigente.animalId, animales.id), isNull(propiedadVigente.hasta)));
  }
}
