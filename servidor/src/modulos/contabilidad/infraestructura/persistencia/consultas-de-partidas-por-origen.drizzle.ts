import { and, asc, count, eq, gte, isNotNull, lte, type SQL } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { PartidaDeUnOrigenDto, PartidasPorOrigenDto } from '../../aplicacion/dto/reporte.dto.js';
import type {
  ConsultasDePartidasPorOrigen,
  FiltroDePartidasPorOrigen,
} from '../../aplicacion/puertos/puertos-de-reportes.js';
import { partidas } from './partidas.tablas.js';

function delFiltro({ modulo, documentoId, desde, hasta }: FiltroDePartidasPorOrigen): SQL | undefined {
  return and(
    isNotNull(partidas.origenDocumentoId),
    modulo ? eq(partidas.origenModulo, modulo) : undefined,
    documentoId ? eq(partidas.origenDocumentoId, documentoId) : undefined,
    desde ? gte(partidas.fecha, desde) : undefined,
    hasta ? lte(partidas.fecha, hasta) : undefined,
  );
}

/** La tabla tiene seguridad por empresa (RLS): solo se ven las partidas de la empresa activa. */
export class ConsultasDePartidasPorOrigenDrizzle implements ConsultasDePartidasPorOrigen {
  async listar(filtro: FiltroDePartidasPorOrigen): Promise<PartidasPorOrigenDto> {
    const donde = delFiltro(filtro);
    const tx = transaccionEnCurso();
    const [{ total } = { total: 0 }] = await tx.select({ total: count() }).from(partidas).where(donde);
    const filas = await tx
      .select()
      .from(partidas)
      .where(donde)
      .orderBy(asc(partidas.origenModulo), asc(partidas.fecha), asc(partidas.numero), asc(partidas.id))
      .limit(filtro.tamano)
      .offset((filtro.pagina - 1) * filtro.tamano);
    return { total, elementos: filas.map(aDto) };
  }
}

function aDto(fila: typeof partidas.$inferSelect): PartidaDeUnOrigenDto {
  return {
    modulo: fila.origenModulo ?? '',
    documentoId: fila.origenDocumentoId ?? '',
    partidaId: fila.id,
    numero: fila.numero,
    fecha: fila.fecha,
    tipo: fila.tipo,
    estado: fila.estado,
    glosa: fila.glosa,
    total: fila.total,
    esReversa: fila.reversaDeId !== null,
  };
}
