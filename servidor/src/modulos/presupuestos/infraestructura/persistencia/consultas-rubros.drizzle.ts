import { asc, eq, getTableColumns } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RubroDto } from '../../aplicacion/dto/rubro.dto.js';
import type { ConsultasRubros } from '../../aplicacion/puertos/consultas-rubros.js';
import { mapeadorDeRubro } from './rubro.mapeador.js';
import { rubros } from './rubros.tablas.js';

const columnas = { ...getTableColumns(rubros) };

export class ConsultasRubrosDrizzle implements ConsultasRubros {
  async listar(): Promise<RubroDto[]> {
    const filas = await this.consulta().orderBy(asc(rubros.orden), asc(rubros.nombre));
    return filas.map(mapeadorDeRubro.aDto);
  }

  async obtener(rubroId: string): Promise<RubroDto> {
    const [fila] = await this.consulta().where(eq(rubros.id, rubroId));
    if (!fila) throw new RecursoNoEncontrado('El rubro');
    return mapeadorDeRubro.aDto(fila);
  }

  private consulta() {
    return transaccionEnCurso().select(columnas).from(rubros);
  }
}
