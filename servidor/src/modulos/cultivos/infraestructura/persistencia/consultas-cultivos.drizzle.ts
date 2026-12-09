import { asc, eq, getTableColumns } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { CultivoDto } from '../../aplicacion/dto/cultivo.dto.js';
import type { ConsultasCultivos } from '../../aplicacion/puertos/consultas-cultivos.js';
import { mapeadorDeCultivo } from './cultivo.mapeador.js';
import { cultivos } from './cultivos.tablas.js';

const columnas = { ...getTableColumns(cultivos) };

export class ConsultasCultivosDrizzle implements ConsultasCultivos {
  async listar(): Promise<CultivoDto[]> {
    const filas = await this.consulta().orderBy(asc(cultivos.nombre));
    return filas.map(mapeadorDeCultivo.aDto);
  }

  async obtener(cultivoId: string): Promise<CultivoDto> {
    const [fila] = await this.consulta().where(eq(cultivos.id, cultivoId));
    if (!fila) throw new RecursoNoEncontrado('El cultivo');
    return mapeadorDeCultivo.aDto(fila);
  }

  private consulta() {
    return transaccionEnCurso().select(columnas).from(cultivos);
  }
}
