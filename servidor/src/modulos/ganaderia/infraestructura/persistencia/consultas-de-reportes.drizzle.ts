import { areteONombre } from './arete-o-nombre.js';
import { and, asc, eq, gte, isNull, lte, or, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import type {
  ConsultasDeReportes,
  FiltroDePesajesParaGanancia,
} from '../../aplicacion/puertos/consultas-de-reportes.js';
import type { TramoDeGanadoAjeno } from '../../dominio/ganado-ajeno.js';
import type { TenenciaDeEstablecimiento } from '../../dominio/establecimiento.js';
import type { PesajeParaGanancia } from '../../dominio/ganancia-de-peso.js';
import type { HembraParaIndicadores } from '../../dominio/indicadores-del-hato.js';
import { animales } from './animales.tablas.js';
import { categoriasDeAnimales } from './historiales-de-animales.tablas.js';
import { animalesEnLotes } from './pertenencias-a-lotes.tablas.js';
import { hembrasDelPeriodo } from './hembras-para-indicadores.drizzle.js';
import { establecimientos } from './establecimientos.tablas.js';
import { lotes } from './lotes.tablas.js';
import { pesajes } from './pesajes.tablas.js';

const columnasDePesaje = {
  animalId: pesajes.animalId,
  arete: areteONombre(animales),
  categoria: categoriasDeAnimales.categoria,
  loteNombre: lotes.nombre,
  localidadNombre: localidades.nombre,
  fecha: pesajes.fecha,
  pesoKg: pesajes.pesoKg,
};

type FilaDeAjeno = Pick<
  TramoDeGanadoAjeno,
  'arete' | 'especie' | 'categoria' | 'propietario' | 'propiedad' | 'entrada' | 'salida' | 'dias'
> & {
  animal_id: string;
  localidad_id: string;
  propietario_id: string | null;
  porcentaje_propio: string | null;
};
/** El renglón del historial (categoría o lote) que valía el día del pesaje: el lote y la categoría de entonces, no los de hoy. */
const vigenteElDiaDelPesaje = (historial: typeof categoriasDeAnimales | typeof animalesEnLotes) =>
  and(
    eq(historial.animalId, pesajes.animalId),
    lte(historial.desde, pesajes.fecha),
    or(isNull(historial.hasta), gte(historial.hasta, pesajes.fecha)),
  );

const delFiltro = ({ desde, hasta, loteId, categoria }: FiltroDePesajesParaGanancia) =>
  and(
    gte(pesajes.fecha, desde),
    lte(pesajes.fecha, hasta),
    loteId ? eq(animalesEnLotes.loteId, loteId) : undefined,
    categoria ? eq(categoriasDeAnimales.categoria, categoria) : undefined,
  );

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

  async ganadoAjeno(desde: string, hasta: string): Promise<TramoDeGanadoAjeno[]> {
    const { rows } = await transaccionEnCurso().execute<FilaDeAjeno>(
      sql`select animal_id, arete, especie, categoria, localidad_id, propietario_id, propietario, propiedad,
                 porcentaje_propio, entrada::text, salida::text, dias
            from ganaderia.ganado_ajeno(${desde}::date, ${hasta}::date)`,
    );
    return rows.map((fila) => ({
      ...{ animalId: fila.animal_id, arete: fila.arete, especie: fila.especie, categoria: fila.categoria },
      ...{ localidadId: fila.localidad_id, propietarioId: fila.propietario_id, propietario: fila.propietario },
      ...{ propiedad: fila.propiedad, porcentajePropio: fila.porcentaje_propio, dias: fila.dias },
      entrada: fila.entrada,
      salida: fila.salida,
    }));
  }

  async pesajesDelPeriodo(filtro: FiltroDePesajesParaGanancia): Promise<PesajeParaGanancia[]> {
    const filas = await transaccionEnCurso()
      .select(columnasDePesaje)
      .from(pesajes)
      .innerJoin(animales, eq(animales.id, pesajes.animalId))
      .innerJoin(localidades, eq(localidades.id, animales.localidadId))
      .innerJoin(categoriasDeAnimales, vigenteElDiaDelPesaje(categoriasDeAnimales))
      .leftJoin(animalesEnLotes, vigenteElDiaDelPesaje(animalesEnLotes))
      .leftJoin(lotes, eq(lotes.id, animalesEnLotes.loteId))
      .where(delFiltro(filtro))
      .orderBy(asc(pesajes.fecha))
      .limit(filtro.limite);
    return filas.map((fila) => ({ ...fila, pesoKg: Number(fila.pesoKg) }));
  }

  hembrasParaIndicadores(periodo: { desde: string; hasta: string }): Promise<HembraParaIndicadores[]> {
    return hembrasDelPeriodo(periodo);
  }
}
