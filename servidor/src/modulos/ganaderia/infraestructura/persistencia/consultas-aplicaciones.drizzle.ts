import { areteONombre } from './arete-o-nombre.js';
import { and, asc, desc, eq, gte, lte, sql } from 'drizzle-orm';
import type { AnyPgColumn } from 'drizzle-orm/pg-core';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  AnimalEnRetiroDto,
  AplicacionDto,
  FiltroDeAplicaciones,
  FiltroDeEnRetiro,
  RetiroDeCarneVigenteDto,
  RetiroDeLecheVigenteDto,
} from '../../aplicacion/dto/aplicacion-sanitaria.dto.js';
import type { ConsultasAplicaciones } from '../../aplicacion/puertos/consultas-aplicaciones.js';
import type { Especie } from '../../dominio/especies.js';
import { animales } from './animales.tablas.js';
import { aplicaciones } from './aplicaciones.tablas.js';
import { lotes } from './lotes.tablas.js';
import { lotesEnRetiro } from './lotes-en-retiro.drizzle.js';
import { productosSanitarios } from './productos-sanitarios.tablas.js';

/** El máximo de aplicaciones que devuelve una lista: la pantalla pide por animal, producto, jornada o rango de fechas. */
const MAXIMO_DE_LA_LISTA = 1000;

const columnas = {
  id: aplicaciones.id,
  animalId: aplicaciones.animalId,
  arete: areteONombre(animales),
  loteId: aplicaciones.loteId,
  loteCodigo: lotes.codigo,
  cabezas: aplicaciones.cabezas,
  fecha: aplicaciones.fecha,
  productoId: aplicaciones.productoId,
  productoNombre: productosSanitarios.nombre,
  motivo: aplicaciones.motivo,
  dosis: aplicaciones.dosis,
  unidadDeDosis: aplicaciones.unidadDeDosis,
  via: aplicaciones.via,
  aplicadoPor: aplicaciones.aplicadoPor,
  retiroDeLecheHasta: aplicaciones.retiroDeLecheHasta,
  retiroDeCarneHasta: aplicaciones.retiroDeCarneHasta,
  diasDeRetiroDeHuevos: aplicaciones.diasDeRetiroDeHuevos,
  retiroDeHuevosHasta: aplicaciones.retiroDeHuevosHasta,
  jornadaId: aplicaciones.jornadaId,
  documentoDeInventarioId: aplicaciones.documentoDeInventarioId,
  estado: aplicaciones.estado,
  anuladoEn: sql<string | null>`to_char(${aplicaciones.anuladoEn} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')`,
  motivoDeAnulacion: aplicaciones.motivoDeAnulacion,
};

/** El retiro que más dura entre los que aún no vencen a `hoy` (nulo si todos vencieron). */
const retiroMasLargoQueNoVence = (columna: AnyPgColumn, hoy: string) =>
  sql<string | null>`max(${columna}) filter (where ${columna} >= ${hoy})`;

function condicionDeRetiro(clase: FiltroDeEnRetiro['clase'], leche: unknown, carne: unknown) {
  if (clase === 'leche') return sql`${leche} is not null`;
  if (clase === 'carne') return sql`${carne} is not null`;
  return sql`(${leche} is not null or ${carne} is not null)`;
}

/** Las aplicaciones vigentes hasta `hoy` de la finca y la especie pedidas. */
const vigentesDe = (hoy: string, { localidadId, especie }: FiltroDeEnRetiro) =>
  and(
    eq(aplicaciones.estado, 'vigente'),
    lte(aplicaciones.fecha, hoy),
    localidadId ? eq(animales.localidadId, localidadId) : undefined,
    especie ? eq(animales.especie, especie as Especie) : undefined,
  );

/** Por animal, lo que más dura cada retiro entre sus aplicaciones vigentes que aún no vencen. */
function animalesEnRetiro(
  hoy: string,
  { clase, localidadId, especie }: FiltroDeEnRetiro,
): Promise<AnimalEnRetiroDto[]> {
  const leche = retiroMasLargoQueNoVence(aplicaciones.retiroDeLecheHasta, hoy);
  const carne = retiroMasLargoQueNoVence(aplicaciones.retiroDeCarneHasta, hoy);
  return transaccionEnCurso()
    .select({
      animalId: aplicaciones.animalId,
      arete: areteONombre(animales),
      localidadId: animales.localidadId,
      retiroDeLecheHasta: leche,
      retiroDeCarneHasta: carne,
    })
    .from(aplicaciones)
    .innerJoin(animales, eq(animales.id, aplicaciones.animalId))
    .where(vigentesDe(hoy, { localidadId, especie }))
    .groupBy(aplicaciones.animalId, animales.arete, animales.especie, animales.nombre, animales.localidadId)
    .having(sql`${condicionDeRetiro(clase, leche, carne)}`)
    .orderBy(asc(animales.arete), asc(aplicaciones.animalId));
}

/** Lee `aplicaciones` con el arete del animal y el nombre del producto; la seguridad (RLS) limita lo que ve cada quien. */
export class ConsultasAplicacionesDrizzle implements ConsultasAplicaciones {
  async obtener(aplicacionId: string): Promise<AplicacionDto> {
    const [fila] = await this.consulta().where(eq(aplicaciones.id, aplicacionId));
    if (!fila) throw new RecursoNoEncontrado('La aplicación');
    return fila;
  }

  listar({ animalId, loteId, productoId, jornadaId, desde, hasta }: FiltroDeAplicaciones): Promise<AplicacionDto[]> {
    return this.consulta()
      .where(
        and(
          animalId ? eq(aplicaciones.animalId, animalId) : undefined,
          loteId ? eq(aplicaciones.loteId, loteId) : undefined,
          productoId ? eq(aplicaciones.productoId, productoId) : undefined,
          jornadaId ? eq(aplicaciones.jornadaId, jornadaId) : undefined,
          desde ? gte(aplicaciones.fecha, desde) : undefined,
          hasta ? lte(aplicaciones.fecha, hasta) : undefined,
        ),
      )
      .orderBy(desc(aplicaciones.fecha), desc(aplicaciones.creadoEn), desc(aplicaciones.id))
      .limit(MAXIMO_DE_LA_LISTA);
  }

  deLaJornada(jornadaId: string): Promise<AplicacionDto[]> {
    return this.consulta()
      .where(eq(aplicaciones.jornadaId, jornadaId))
      .orderBy(asc(aplicaciones.fecha), asc(aplicaciones.id));
  }

  delAnimal(animalId: string): Promise<AplicacionDto[]> {
    return this.consulta()
      .where(eq(aplicaciones.animalId, animalId))
      .orderBy(desc(aplicaciones.fecha), desc(aplicaciones.creadoEn), desc(aplicaciones.id));
  }

  /** Los animales y, después, los lotes por cabezas que siguen en retiro. */
  async enRetiro(hoy: string, filtro: FiltroDeEnRetiro): Promise<AnimalEnRetiroDto[]> {
    return [...(await animalesEnRetiro(hoy, filtro)), ...(await lotesEnRetiro(hoy, filtro))];
  }

  async retiroDeLeche(animalId: string, fecha: string): Promise<RetiroDeLecheVigenteDto | null> {
    const [fila] = await this.consulta()
      .where(
        and(
          eq(aplicaciones.animalId, animalId),
          eq(aplicaciones.estado, 'vigente'),
          lte(aplicaciones.fecha, fecha),
          gte(aplicaciones.retiroDeLecheHasta, fecha),
        ),
      )
      .orderBy(desc(aplicaciones.retiroDeLecheHasta), desc(aplicaciones.id))
      .limit(1);
    if (!fila || fila.retiroDeLecheHasta === null) return null;
    const { id: aplicacionId, productoId, productoNombre, fecha: aplicadaEl, retiroDeLecheHasta } = fila;
    return { aplicacionId, productoId, productoNombre, aplicadaEl, retiroDeLecheHasta };
  }

  async retiroDeCarne(animalId: string, fecha: string): Promise<RetiroDeCarneVigenteDto | null> {
    const [fila] = await this.consulta()
      .where(
        and(
          eq(aplicaciones.animalId, animalId),
          eq(aplicaciones.estado, 'vigente'),
          lte(aplicaciones.fecha, fecha),
          gte(aplicaciones.retiroDeCarneHasta, fecha),
        ),
      )
      .orderBy(desc(aplicaciones.retiroDeCarneHasta), desc(aplicaciones.id))
      .limit(1);
    if (!fila || fila.retiroDeCarneHasta === null) return null;
    const { id: aplicacionId, productoId, productoNombre, fecha: aplicadaEl, retiroDeCarneHasta } = fila;
    return { aplicacionId, productoId, productoNombre, aplicadaEl, retiroDeCarneHasta };
  }

  private consulta() {
    return transaccionEnCurso()
      .select(columnas)
      .from(aplicaciones)
      .leftJoin(animales, eq(animales.id, aplicaciones.animalId))
      .leftJoin(lotes, eq(lotes.id, aplicaciones.loteId))
      .innerJoin(productosSanitarios, eq(productosSanitarios.id, aplicaciones.productoId));
  }
}
