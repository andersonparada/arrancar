import { and, asc, eq, gte, lte, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import type {
  ConsultasDeReportes,
  FilaDeGanadoAjeno,
  FiltroDePesajesParaGanancia,
} from '../../aplicacion/puertos/consultas-de-reportes.js';
import type { TenenciaDeEstablecimiento } from '../../dominio/establecimiento.js';
import type { PesajeParaGanancia } from '../../dominio/ganancia-de-peso.js';
import type { HembraParaIndicadores } from '../../dominio/indicadores-del-hato.js';
import { animales } from './animales.tablas.js';
import { hembrasConHistoria } from './hembras-para-indicadores.drizzle.js';
import { establecimientos } from './establecimientos.tablas.js';
import { lotes } from './lotes.tablas.js';
import { pesajes } from './pesajes.tablas.js';

/** El tope de pesajes que un reporte lee: con más, conviene pedirlo por lote o en rangos más cortos. */
const MAXIMO_DE_PESAJES = 20000;

const columnasDePesaje = {
  animalId: pesajes.animalId,
  arete: animales.arete,
  categoria: animales.categoria,
  loteNombre: lotes.nombre,
  localidadNombre: localidades.nombre,
  fecha: pesajes.fecha,
  pesoKg: pesajes.pesoKg,
};

type FilaDeAjeno = {
  localidad_id: string;
  propietario_id: string | null;
  propietario: string | null;
  propiedad: FilaDeGanadoAjeno['propiedad'];
  porcentaje_propio: string | null;
  cabezas: number;
  cabezas_dia: string;
};

/** Lee lo que los reportes de Ganadería necesitan: lo que tiene RLS la usa; lo histórico por finca va por funciones. */
export class ConsultasDeReportesDrizzle implements ConsultasDeReportes {
  async alcanceLimitado(): Promise<boolean> {
    const { rows } = await transaccionEnCurso().execute<{ limitado: boolean }>(sql`
      select not ('empresas.localidades' = any (string_to_array(coalesce(current_setting('app.alcance_total', true), ''), ',')))
             as limitado`);
    return rows[0]?.limitado ?? true;
  }

  async tenenciasDeLasFincas(): Promise<Map<string, TenenciaDeEstablecimiento>> {
    const filas = await transaccionEnCurso()
      .select({ localidadId: establecimientos.localidadId, tenencia: establecimientos.tenencia })
      .from(establecimientos);
    return new Map(filas.map((fila) => [fila.localidadId, fila.tenencia]));
  }

  async ganadoAjeno(desde: string, hasta: string): Promise<FilaDeGanadoAjeno[]> {
    const { rows } = await transaccionEnCurso().execute<FilaDeAjeno>(sql`
      select localidad_id, propietario_id, propietario, propiedad, porcentaje_propio, cabezas, cabezas_dia::text
        from ganaderia.ganado_ajeno(${desde}::date, ${hasta}::date)`);
    return rows.map((fila) => ({
      localidadId: fila.localidad_id,
      propietarioId: fila.propietario_id,
      propietario: fila.propietario,
      propiedad: fila.propiedad,
      porcentajePropio: fila.porcentaje_propio,
      cabezas: fila.cabezas,
      cabezasDia: Number(fila.cabezas_dia),
    }));
  }

  async pesajesDelPeriodo({
    desde,
    hasta,
    loteId,
    categoria,
  }: FiltroDePesajesParaGanancia): Promise<PesajeParaGanancia[]> {
    const filas = await transaccionEnCurso()
      .select(columnasDePesaje)
      .from(pesajes)
      .innerJoin(animales, eq(animales.id, pesajes.animalId))
      .innerJoin(localidades, eq(localidades.id, animales.localidadId))
      .leftJoin(lotes, eq(lotes.id, animales.loteId))
      .where(
        and(
          gte(pesajes.fecha, desde),
          lte(pesajes.fecha, hasta),
          loteId ? eq(animales.loteId, loteId) : undefined,
          categoria ? eq(animales.categoria, categoria) : undefined,
        ),
      )
      .orderBy(asc(pesajes.fecha))
      .limit(MAXIMO_DE_PESAJES);
    return filas.map((fila) => ({ ...fila, pesoKg: Number(fila.pesoKg) }));
  }

  hembrasParaIndicadores(filtro: { localidadId?: string }): Promise<HembraParaIndicadores[]> {
    return hembrasConHistoria(filtro);
  }
}
