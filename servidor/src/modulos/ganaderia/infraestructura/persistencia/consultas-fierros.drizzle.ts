import { asc, eq, getTableColumns } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { FierroDto } from '../../aplicacion/dto/fierro.dto.js';
import type { ConsultasFierros } from '../../aplicacion/puertos/consultas-fierros.js';
import { mapeadorDeFierro } from './fierro.mapeador.js';
import { fierros } from './fierros.tablas.js';

const columnas = { ...getTableColumns(fierros) };

export class ConsultasFierrosDrizzle implements ConsultasFierros {
  async listar(): Promise<FierroDto[]> {
    const filas = await this.consulta().orderBy(asc(fierros.nombre));
    return filas.map(mapeadorDeFierro.aDto);
  }

  async obtener(fierroId: string): Promise<FierroDto> {
    const [fila] = await this.consulta().where(eq(fierros.id, fierroId));
    if (!fila) throw new RecursoNoEncontrado('El fierro');
    return mapeadorDeFierro.aDto(fila);
  }

  private consulta() {
    return transaccionEnCurso().select(columnas).from(fierros);
  }
}
