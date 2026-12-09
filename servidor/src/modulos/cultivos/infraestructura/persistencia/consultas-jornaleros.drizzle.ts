import { asc, eq, getTableColumns } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { JornaleroDto } from '../../aplicacion/dto/jornalero.dto.js';
import type { ConsultasJornaleros } from '../../aplicacion/puertos/consultas-jornaleros.js';
import { mapeadorDeJornalero } from './jornalero.mapeador.js';
import { jornaleros } from './jornaleros.tablas.js';

const columnas = { ...getTableColumns(jornaleros) };

export class ConsultasJornalerosDrizzle implements ConsultasJornaleros {
  async listar(): Promise<JornaleroDto[]> {
    const filas = await this.consulta().orderBy(asc(jornaleros.nombre));
    return filas.map(mapeadorDeJornalero.aDto);
  }

  async obtener(jornaleroId: string): Promise<JornaleroDto> {
    const [fila] = await this.consulta().where(eq(jornaleros.id, jornaleroId));
    if (!fila) throw new RecursoNoEncontrado('El jornalero');
    return mapeadorDeJornalero.aDto(fila);
  }

  private consulta() {
    return transaccionEnCurso().select(columnas).from(jornaleros);
  }
}
