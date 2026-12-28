import { areteONombre } from './arete-o-nombre.js';
import { and, asc, eq, inArray, isNotNull, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { CATEGORIAS_DE_CRIA } from '../../dominio/destete.js';
import { ESPECIES, pareCamada } from '../../dominio/especies.js';
import type {
  CamadaSinCerrar,
  CriaEnElHato,
  HembraConEventos,
} from '../../aplicacion/dto/pendientes-de-reproduccion.dto.js';
import type { ConsultasDePendientesDeReproduccion } from '../../aplicacion/puertos/consultas-de-pendientes-de-reproduccion.js';
import { animales } from './animales.tablas.js';
import { destetesDeCamada as destetes } from './destetes-de-camada.tablas.js';
import { lactancias, partos } from './partos.tablas.js';
import { diagnosticos, servicios } from './servicios.tablas.js';

const madre = alias(animales, 'madre');
const columnasDeCria = {
  id: animales.id,
  arete: areteONombre(animales),
  nombre: animales.nombre,
  madreArete: areteONombre(madre),
  especie: animales.especie,
  sexo: animales.sexo,
  categoria: animales.categoria,
  fechaDeNacimiento: animales.fechaDeNacimiento,
};
const enElHato = and(eq(animales.sexo, 'hembra'), eq(animales.estado, 'en_hato'));

/** Lee en bloque (una consulta por tabla, no por hembra) lo reproductivo de las hembras en el hato; RLS limita las fincas. */
export class ConsultasDePendientesDeReproduccionDrizzle implements ConsultasDePendientesDeReproduccion {
  async hembrasEnElHato(): Promise<HembraConEventos[]> {
    const db = transaccionEnCurso();
    const hembras = await db
      .select({ id: animales.id, arete: animales.arete, especie: animales.especie })
      .from(animales)
      .where(enElHato)
      .orderBy(asc(animales.id));
    const ids = new Map<string, HembraConEventos>(
      hembras.map((h) => [h.id, { ...h, servicios: [], diagnosticos: [], partos: [], lactancias: [], destetes: [] }]),
    );
    const filasDeServicios = await db
      .select({ hembraId: servicios.hembraId, fecha: servicios.fecha })
      .from(servicios)
      .innerJoin(animales, eq(animales.id, servicios.hembraId))
      .where(enElHato);
    for (const f of filasDeServicios) ids.get(f.hembraId)?.servicios.push(f.fecha);
    await this.agregarDiagnosticosPartosYLactancias(ids);
    return [...ids.values()];
  }

  async criasEnElHato(): Promise<CriaEnElHato[]> {
    const filas = await transaccionEnCurso()
      .select(columnasDeCria)
      .from(animales)
      .leftJoin(madre, eq(madre.id, animales.madreId))
      .where(
        and(
          eq(animales.estado, 'en_hato'),
          inArray(animales.categoria, [...CATEGORIAS_DE_CRIA]),
          isNotNull(animales.fechaDeNacimiento),
        ),
      )
      .orderBy(asc(animales.id));
    return filas.flatMap(({ fechaDeNacimiento, ...resto }) =>
      fechaDeNacimiento ? [{ ...resto, fechaDeNacimiento }] : [],
    );
  }

  /** Con los partos sin camada (abortos, sin vivos): también sacan de la lista la camada anterior. */
  async partosDeCamada(): Promise<CamadaSinCerrar[]> {
    return transaccionEnCurso()
      .select({
        animalId: partos.madreId,
        arete: areteONombre(animales),
        especie: animales.especie,
        partoId: partos.id,
        fecha: partos.fecha,
        nacidosVivos: partos.criasVivas,
        loteId: partos.loteDeCriasId,
        destetada: sql<boolean>`${destetes.id} is not null`,
      })
      .from(partos)
      .innerJoin(animales, eq(animales.id, partos.madreId))
      .leftJoin(destetes, and(eq(destetes.partoId, partos.id), eq(destetes.estado, 'vigente')))
      .where(and(eq(partos.estado, 'vigente'), inArray(animales.especie, ESPECIES.filter(pareCamada))));
  }

  private async agregarDiagnosticosPartosYLactancias(hembras: Map<string, HembraConEventos>): Promise<void> {
    await this.agregarDiagnosticos(hembras);
    await this.agregarPartos(hembras);
    await this.agregarLactancias(hembras);
    await this.agregarDestetes(hembras);
  }

  private async agregarDestetes(hembras: Map<string, HembraConEventos>): Promise<void> {
    const filas = await transaccionEnCurso()
      .select({ madreId: destetes.madreId, partoId: destetes.partoId, fecha: destetes.fecha })
      .from(destetes)
      .innerJoin(animales, eq(animales.id, destetes.madreId))
      .where(and(enElHato, eq(destetes.estado, 'vigente')));
    for (const { madreId, ...d } of filas) hembras.get(madreId)?.destetes.push(d);
  }

  private async agregarDiagnosticos(hembras: Map<string, HembraConEventos>): Promise<void> {
    const filas = await transaccionEnCurso()
      .select({
        hembraId: diagnosticos.hembraId,
        fecha: diagnosticos.fecha,
        resultado: diagnosticos.resultado,
        fechaProbableDeParto: diagnosticos.fechaProbableDeParto,
      })
      .from(diagnosticos)
      .innerJoin(animales, eq(animales.id, diagnosticos.hembraId))
      .where(enElHato);
    for (const { hembraId, ...d } of filas) hembras.get(hembraId)?.diagnosticos.push(d);
  }

  private async agregarPartos(hembras: Map<string, HembraConEventos>): Promise<void> {
    const filas = await transaccionEnCurso()
      .select({
        madreId: partos.madreId,
        id: partos.id,
        fecha: partos.fecha,
        tipo: partos.tipo,
        criasVivas: partos.criasVivas,
      })
      .from(partos)
      .innerJoin(animales, eq(animales.id, partos.madreId))
      .where(and(enElHato, eq(partos.estado, 'vigente')));
    for (const { madreId, ...p } of filas) hembras.get(madreId)?.partos.push(p);
  }

  private async agregarLactancias(hembras: Map<string, HembraConEventos>): Promise<void> {
    const filas = await transaccionEnCurso()
      .select({
        hembraId: lactancias.hembraId,
        desde: lactancias.desde,
        hasta: lactancias.hasta,
        motivoDeCierre: lactancias.motivoDeCierre,
      })
      .from(lactancias)
      .innerJoin(animales, eq(animales.id, lactancias.hembraId))
      .where(enElHato);
    for (const { hembraId, ...l } of filas) hembras.get(hembraId)?.lactancias.push(l);
  }
}
