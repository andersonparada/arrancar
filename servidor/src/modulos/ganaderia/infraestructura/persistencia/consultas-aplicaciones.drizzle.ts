import { and, asc, desc, eq, gte, lte, sql } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  AnimalEnRetiroDto,
  AplicacionDto,
  FiltroDeAplicaciones,
  FiltroDeEnRetiro,
} from '../../aplicacion/dto/aplicacion-sanitaria.dto.js';
import type { ConsultasAplicaciones } from '../../aplicacion/puertos/consultas-aplicaciones.js';
import { animales } from './animales.tablas.js';
import { aplicaciones } from './aplicaciones.tablas.js';
import { productosSanitarios } from './productos-sanitarios.tablas.js';

/** El máximo de aplicaciones que devuelve una lista: la pantalla pide por animal, producto, jornada o rango de fechas. */
const MAXIMO_DE_LA_LISTA = 1000;

const columnas = {
  id: aplicaciones.id,
  animalId: aplicaciones.animalId,
  arete: animales.arete,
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
  jornadaId: aplicaciones.jornadaId,
  documentoDeInventarioId: aplicaciones.documentoDeInventarioId,
  estado: aplicaciones.estado,
  anuladoEn: sql<string | null>`to_char(${aplicaciones.anuladoEn} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')`,
  motivoDeAnulacion: aplicaciones.motivoDeAnulacion,
};

/** Lee `aplicaciones` con el arete del animal y el nombre del producto; la seguridad (RLS) limita lo que ve cada quien. */
export class ConsultasAplicacionesDrizzle implements ConsultasAplicaciones {
  async obtener(aplicacionId: string): Promise<AplicacionDto> {
    const [fila] = await this.consulta().where(eq(aplicaciones.id, aplicacionId));
    if (!fila) throw new RecursoNoEncontrado('La aplicación');
    return fila;
  }

  listar({ animalId, productoId, jornadaId, desde, hasta }: FiltroDeAplicaciones): Promise<AplicacionDto[]> {
    return this.consulta()
      .where(
        and(
          animalId ? eq(aplicaciones.animalId, animalId) : undefined,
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

  /** Por animal, lo que más dura cada retiro entre sus aplicaciones vigentes que aún no vencen. */
  enRetiro(hoy: string, { clase, localidadId }: FiltroDeEnRetiro): Promise<AnimalEnRetiroDto[]> {
    const leche = sql<
      string | null
    >`max(${aplicaciones.retiroDeLecheHasta}) filter (where ${aplicaciones.retiroDeLecheHasta} >= ${hoy})`;
    const carne = sql<
      string | null
    >`max(${aplicaciones.retiroDeCarneHasta}) filter (where ${aplicaciones.retiroDeCarneHasta} >= ${hoy})`;
    return transaccionEnCurso()
      .select({
        animalId: aplicaciones.animalId,
        arete: animales.arete,
        localidadId: animales.localidadId,
        retiroDeLecheHasta: leche,
        retiroDeCarneHasta: carne,
      })
      .from(aplicaciones)
      .innerJoin(animales, eq(animales.id, aplicaciones.animalId))
      .where(and(eq(aplicaciones.estado, 'vigente'), localidadId ? eq(animales.localidadId, localidadId) : undefined))
      .groupBy(aplicaciones.animalId, animales.arete, animales.localidadId)
      .having(sql`${this.condicionDeRetiro(clase, leche, carne)}`)
      .orderBy(asc(animales.arete), asc(aplicaciones.animalId));
  }

  private condicionDeRetiro(clase: FiltroDeEnRetiro['clase'], leche: unknown, carne: unknown) {
    if (clase === 'leche') return sql`${leche} is not null`;
    if (clase === 'carne') return sql`${carne} is not null`;
    return sql`(${leche} is not null or ${carne} is not null)`;
  }

  private consulta() {
    return transaccionEnCurso()
      .select(columnas)
      .from(aplicaciones)
      .innerJoin(animales, eq(animales.id, aplicaciones.animalId))
      .innerJoin(productosSanitarios, eq(productosSanitarios.id, aplicaciones.productoId));
  }
}
