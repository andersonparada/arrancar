import { and, desc, eq, gte, lte } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import type { FiltroDeJornadas, JornadaDto } from '../../aplicacion/dto/jornada.dto.js';
import type { ConsultasJornadas } from '../../aplicacion/puertos/consultas-jornadas.js';
import { jornadas } from './jornadas.tablas.js';
import { lotes } from './lotes.tablas.js';

const columnas = {
  id: jornadas.id,
  fecha: jornadas.fecha,
  localidadId: jornadas.localidadId,
  localidadNombre: localidades.nombre,
  loteId: jornadas.loteId,
  loteNombre: lotes.nombre,
  actividad: jornadas.actividad,
  responsable: jornadas.responsable,
  observaciones: jornadas.observaciones,
  cerrada: jornadas.cerrada,
};

export class ConsultasJornadasDrizzle implements ConsultasJornadas {
  async listar({ localidadId, actividad, desde, hasta }: FiltroDeJornadas): Promise<JornadaDto[]> {
    return this.consulta()
      .where(
        and(
          localidadId ? eq(jornadas.localidadId, localidadId) : undefined,
          actividad ? eq(jornadas.actividad, actividad) : undefined,
          desde ? gte(jornadas.fecha, desde) : undefined,
          hasta ? lte(jornadas.fecha, hasta) : undefined,
        ),
      )
      .orderBy(desc(jornadas.fecha), desc(jornadas.creadoEn), desc(jornadas.id));
  }

  async obtener(jornadaId: string): Promise<JornadaDto> {
    const [fila] = await this.consulta().where(eq(jornadas.id, jornadaId));
    if (!fila) throw new RecursoNoEncontrado('La jornada');
    return fila;
  }

  private consulta() {
    return transaccionEnCurso()
      .select(columnas)
      .from(jornadas)
      .innerJoin(localidades, eq(localidades.id, jornadas.localidadId))
      .leftJoin(lotes, eq(lotes.id, jornadas.loteId));
  }
}
