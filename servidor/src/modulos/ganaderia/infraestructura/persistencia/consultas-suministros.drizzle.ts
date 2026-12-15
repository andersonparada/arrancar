import { and, desc, eq, gte, lte, sql } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';
import type { FiltroDeSuministros, SuministroDto } from '../../aplicacion/dto/suministro.dto.js';
import type { ConsultasSuministros } from '../../aplicacion/puertos/consultas-suministros.js';
import { lotes } from './lotes.tablas.js';
import { suministros } from './suministros.tablas.js';

/** El máximo de suministros que devuelve una lista: la pantalla pide por lote, artículo o rango de fechas. */
const MAXIMO_DE_LA_LISTA = 1000;

const columnas = {
  id: suministros.id,
  loteId: suministros.loteId,
  loteCodigo: lotes.codigo,
  fecha: suministros.fecha,
  articuloId: suministros.articuloId,
  articuloCodigo: articulos.codigo,
  articuloNombre: articulos.nombre,
  bodegaId: suministros.bodegaId,
  cantidad: suministros.cantidad,
  kilos: suministros.kilos,
  observaciones: suministros.observaciones,
  documentoDeInventarioId: suministros.documentoDeInventarioId,
  estado: suministros.estado,
  anuladoEn: sql<string | null>`to_char(${suministros.anuladoEn} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')`,
  motivoDeAnulacion: suministros.motivoDeAnulacion,
};

/** Lee `suministros` con el código del lote y el artículo; la seguridad (RLS) limita lo que ve cada quien. */
export class ConsultasSuministrosDrizzle implements ConsultasSuministros {
  async obtener(suministroId: string): Promise<SuministroDto> {
    const [fila] = await this.consulta().where(eq(suministros.id, suministroId));
    if (!fila) throw new RecursoNoEncontrado('El suministro');
    return fila;
  }

  listar({ loteId, articuloId, desde, hasta }: FiltroDeSuministros): Promise<SuministroDto[]> {
    return this.consulta()
      .where(
        and(
          loteId ? eq(suministros.loteId, loteId) : undefined,
          articuloId ? eq(suministros.articuloId, articuloId) : undefined,
          desde ? gte(suministros.fecha, desde) : undefined,
          hasta ? lte(suministros.fecha, hasta) : undefined,
        ),
      )
      .orderBy(desc(suministros.fecha), desc(suministros.creadoEn), desc(suministros.id))
      .limit(MAXIMO_DE_LA_LISTA);
  }

  private consulta() {
    return transaccionEnCurso()
      .select(columnas)
      .from(suministros)
      .innerJoin(lotes, eq(lotes.id, suministros.loteId))
      .innerJoin(articulos, eq(articulos.id, suministros.articuloId));
  }
}
